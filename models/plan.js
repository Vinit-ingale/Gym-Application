const {Schema,model} =require("mongoose");

const planSchema=new Schema({
    gymId:{
        type:Schema.Types.ObjectId,
        ref:"gym",
        required:true,
        index: true
    },
    name:{
        type:String,  // "Monthly", "Quarterly", "Yearly"
        required:true,
    },
    durationDays:{
        type:Number,
        required:true,
        min: 1
    },
    price:{
      type:Number,
      required:true,
      min: 0 
    },
    isActive:{
        type:Boolean,
        default:true,
    }
}
, { timestamps: true })

const Plan=model("plan",planSchema);

module.exports=Plan;