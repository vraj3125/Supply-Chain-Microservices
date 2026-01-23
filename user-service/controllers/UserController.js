import uniqid from 'uniqid';
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import otpGenerator from 'otp-generator';
import { User } from '../models/User.js';
import { OTP } from '../models/OTP.js';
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

        const { username, email, phonenumber, password, confirmPassword, imageUrl, type } = req.body;

        if (!username || !phonenumber || !email || !password || !confirmPassword || !type) {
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

        const existingUsers = await User.findOne({ email })

        if (existingUsers) {
            return res.status(400).json({
                success: false,
                message: "User already exists",
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const freshtoken = await tokenGenerator(email)
        const phone = parseInt(phonenumber);
       
        await User.create({
            token: freshtoken, username, email, phonenumber: phone, password: hashedPassword, type: type, image: imageUrl ? imageUrl : `http://api.dicebear.com/5.x/initials/svg?seed=${username}`, verified: false
        })
        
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
            message: "User cannot be registered. Please try again"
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
        const UserSchema = await User.findOne({ email }).select("email token password") 
        if (!UserSchema) {
            return res.status(400).json({
                success: false,
                message: "Invalid User Details!",
            });
        } else {
            if (await bcrypt.compare(password, UserSchema.password)) {
                return res.status(200).json({
                    success: true,
                    message: "User login successfuly",
                    UserSchema
                });

            } else {
                return res.status(400).json({
                    success: false,
                    message: "Invalid User Details!",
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
        const checkUserPresent = await User.findOne({ email });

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

export const profile = async (req, res) =>{
    try{
        // res.send(req.user);
        const userId = req.user._id?.toString();
        if (!userId) {
        return res.status(400).json({
            success: false,
            message: "Invalid user.",
        });
        }

    const cacheKey = `user:${userId}`;

    // Check Redis first
    const cachedUser = await redis.get(cacheKey);
    if (cachedUser) {
      return res.status(200).json({
        success: true,
        message: "Cache Hit",
        user: JSON.parse(cachedUser),
        cached: true
      });
    }

    // Otherwise, fetch fresh user data (from req.user OR DB)
    let freshUser = req.user;

    // In some cases, req.user may not contain full profile → fetch DB
    if (!freshUser.email) {
      freshUser = await User.findById(userId).lean();
    }

    if (!freshUser) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // 3️⃣ Cache for 10 minutes
    await redis.set(cacheKey, JSON.stringify(freshUser), "EX", 600);

    return res.json({
      success: true,
      user: freshUser,
      cached: false
    });

      
    }catch(error){
        console.log(error)
        return res.status(500).json({
        success: false,
        message: "Getting User profile failed"
    })
    }
}


