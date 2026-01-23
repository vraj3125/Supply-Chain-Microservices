import uniqid from 'uniqid';
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import otpGenerator from 'otp-generator';
import { OTP } from '../models/OTP.js';
import { Supplier } from '../models/Supplier.js';
import redis from '../config/redis.js';



const tokenGenerator = async (email) => {
    const uid = uniqid()
    const payload = {
        email,
        uid
    };
    const newtoken = jwt.sign(payload, process.env.JWT_SECRET);
    return newtoken;
}

export const signup = async (req, res) => {
    try {

        // const { supplierName, email, phonenumber, password, confirmPassword, imageUrl, type, businessName, address, city, pincode, state, gstNumber, panNumber,accountHolderName, accountNumber, confirmAccountNumber, ifscCode} = req.body;

        const { 
      supplierName,
      email,
      phoneNumber,
      type,
      password,
      panNumber,
      gstNumber,
      address,
      accountNumber,
      accountHolderName,
      ifscCode,
      termsAndConditionsAccepted,
      confirmAccountNumber,
      confirmPassword,
      businessName,
      imageUrl
        } = req.body;

        if (!supplierName || !phoneNumber || !email || !password || !confirmPassword || !type) {
            return res.status(400).json({
                success: false,
                message: "All fields are required",
            })
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Password and confirm Password fields are not same, please try again",
            })
        }

        // const supplierFields = [
        //         businessName,
        //         address,
        //         address.city,
        //         address.pincode,
        //         address.state,
        //         gstNumber,
        //         panNumber,
        //         payment.bankAccountDetails.accountHolderName,
        //         payment.bankAccountDetails.accountNumber,
        //         confirmAccountNumber,
        //         payment.bankAccountDetails.ifscCode
        //     ];

        // if (supplierFields.some(field => !field || field.trim() === "")) {
        //         return res.status(400).json({
        //             success: false,
        //             message: "All fields are required",
        //         });
        //     }

            if (accountNumber !== confirmAccountNumber) {
                return res.status(400).json({
                    success: false,
                    message: "Account numbers do not match",
                });
            }

        const existingUsers = await Supplier.findOne({ email })

        if (existingUsers) {
            return res.status(400).json({
                success: false,
                message: "Supplier already exists",
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const freshtoken = await tokenGenerator(email)
        const phone = parseInt(phoneNumber);
       
        await Supplier.create({
            token: freshtoken, 
            supplierName, 
            email, 
            phoneNumber: phone, 
            password: hashedPassword, 
            type: 'Supplier', 
            profilePictureUrl: imageUrl ? imageUrl : `http://api.dicebear.com/5.x/initials/svg?seed=${supplierName}`, 
            verified: false,
            panNumber,
            gstNumber, 
            businessName: businessName,
            address: { address: address.address, city: address.city, state: address.state, pinCode: address.pincode },
            payment: {
                bankAccountDetails: {
                    accountHolderName: accountHolderName,
                    accountNumber: accountNumber,
                    ifscCode: ifscCode
                }
            },
            termsAndConditionsAccepted,
        });
        
        const recentOtp = await OTP.find({ email }).sort({ createdAt: -1 }).limit(1);

        //validate otp
        if (recentOtp.length == 0) {
            const otp = await sendOtp(email);
            if (!otp || typeof otp !== 'string' || otp.includes("Error")) {
                return res.status(500).json({
                    success: false,
                    message: "Error occured"
                })
            }
        }

        return res.status(200).json({
            success: true,
            message: "User registered successfully",
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Supplier cannot be registered. Please try again"
        })
    }
}

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required",
            })
        }
        const supplierSchema = await Supplier.findOne({ email }).select("email token password") 
        if (!supplierSchema) {
            return res.status(400).json({
                success: false,
                message: "Invalid Supplier Details!",
            });
        } else {
            if (await bcrypt.compare(password, supplierSchema.password)) {
                return res.status(200).json({
                    success: true,
                    message: "Supplier login successfuly",
                    supplierSchema
                });

            } else {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Supplier Details!",
                });
            }
        }
    } catch (error) {
        console.log(error)
        return res.status(500).json({
        success: false,
        message: "Login failed"
    })
    }
}

const sendOtp = async (email) => {
    try {
        const checkUserPresent = await Supplier.findOne({ email });

        if (checkUserPresent) {
            const otpConfig = {
                upperCaseAlphabets: false,
                lowerCaseAlphabets: false,
                specialChars: false,
                digits: true
            };

            let otp = otpGenerator.generate(6, otpConfig);

            //check unique otp or not
            let result = await OTP.findOne({ otp: otp });
            while (result) {
                otp = otpGenerator.generate(6, otpConfig);
                //check unique otp or not
                result = await OTP.findOne({ otp: otp });
            }

            const otpPayload = { email, otp };

            console.log("OTP Payload: ",otpPayload);

            const otpBody = await OTP.create(otpPayload);
            //await mailSender(email, "Verification email send by Event Sphere", otpTemplate(otp));
            return otp;
        } else {
            return 'Error Occured'
        }

    } catch (error) {
        console.log("ERROR IN AUTH : ", error);
        return error.message
    }

}

// export const profile = async (req, res) =>{
//     try{
//         res.send(req.user);
      
//     }catch(error){
//         console.log(error)
//         return res.status(500).json({
//         success: false,
//         message: "Getting supplier profile failed"
//     })
//     }
// }

export const profile = async (req, res) => {
  try {
    const supplierId = req.user._id.toString();
    const cacheKey = `supplier:${supplierId}`;

    const cached = await redis.get(cacheKey);
    if (cached) {
      return res.json({ success: true, supplier: JSON.parse(cached), cached: true });
    }

    let supplier = await Supplier.findById(supplierId).lean();

    await redis.set(cacheKey, JSON.stringify(supplier), "EX", 600);

    return res.json({ success: true, supplier, cached: false });

  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to get supplier profile" });
  }
};


export const addProductToSupplier = async (req, res) => {
  try {
    const { supplierId } = req.params;
    const { productId } = req.body;
    if (!productId) return res.status(400).json({ success:false, message:'productId required' });

    const supplier = await Supplier.findByIdAndUpdate(
      supplierId,
      { $addToSet: { products: productId } }, // avoids duplicates
      { new: true }
    );

    if (!supplier) return res.status(404).json({ success:false, message:'Supplier not found' });

    return res.status(200).json({ success:true, supplier });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success:false, message: err.message});
  }
};

export const validateSupplier = async (req, res) => {
    try{
        const { supplierId } = req.params;
        const supplier = await Supplier.findById(supplierId);
        console.log("supplier: ",supplier)
        if(supplier){
            return res.json({ valid: true });
        }
        else{
            return res.json({ valid: false });
        }
    }catch(error){
      console.error(error);
      return res.status(500).json({ error: "Server error in validating supplier" });
    }
}
