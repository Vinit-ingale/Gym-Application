const {Schema,model, default: mongoose} =require("mongoose");

const planSchema=new Schema({
    gymId:{
        type:Schema.Types.ObjectId,
        ref:"gym",
        required:true,
    },
    name:{
        type:String,  // "Monthly", "Quarterly", "Yearly"
        required:true,
    },
    durationDays:{
        type:Number,
        required:true,
    },
    price:{
      type:Number,
      required:true
    },
    isActive:{
        type:Boolean,
        default:true,
    }
}
, { timestamps: true })

const Plan=model("plan",planSchema);

module.exports=Plan;