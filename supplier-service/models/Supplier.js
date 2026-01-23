import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema({

    supplierName: {
      type: String,
      required: true,
      trim: true,
    },
    token: {
      type: String,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
    },
    verified: {
      type: Boolean,
      required: true,
      default: false,
    },
    address: {
      address: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      pinCode: { type: String, trim: true },
    },
    forgottoken: {
      type: String,
      default: null
    },
    type: {
      type: String,
      required : true
    },
    businessName:{
        type:String,
        required:true
    },
    payment: {
      acceptedMethods: {
        type: [String],
        default: [],
      },
      terms: {
        type: String,
        trim: true,
      },
      bankAccountDetails: {
        accountHolderName: { type: String, trim: true },
        accountNumber: { type: String, trim: true },
        ifscCode: { type: String, trim: true },
      },
    },
    password: {
      type: String,
      required: true,
      minlength: 3, 
    },
    profilePictureUrl: {
      type: String,
      trim: true,
    },
    termsAndConditionsAccepted: {
      type: Boolean,
      default: false,
    },
     products: [
      {
        type: mongoose.Schema.Types.ObjectId,
      }
    ],
    orders: [
      {
        type: mongoose.Schema.Types.ObjectId,
      }
    ],
    panNumber:{
        type: String,
        required: true
    },
    gstNumber:{
        type: String,
        required: true
    }
},
{
    timestamps: true, // Automatically manages createdAt and updatedAt
}
);


export const Supplier = mongoose.model('Supplier', supplierSchema);
