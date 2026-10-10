const {Schema,model, default: mongoose} =require("mongoose");

const gymSchema= new Schema({
    name:{
        type:String,
        required:true,
    },
    ownerName:{
       type:String,
       required:true
    },
    contactEmail:{
        type:String,
        required:true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    phone:{
        type:String,
        required:true
    },
    address:{
        type:String,
    },

    subscriptionPlan:{
        type:String,
        enum:['BASIC','PRO','ENTERPRISE'],
        default:'BASIC',
    },
    subscriptionStatus:{
        type:String,
        enum:['ACTIVE','EXPIRED','TRIAL'],
        default:'TRIAL'
    },
    subscriptionExpiry:{
        type:Date
    },

    razorpayKeyId:{
        type:String,
    },
    razorpayKeySecret:{
         type:String,
    },
    razorpayWebhookSecret:{
          type:String,
    }
    
},{timestamps:true})

const Gym=model('gym',gymSchema)
module.exports=Gym;