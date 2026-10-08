const { Schema, model } = require("mongoose");;

const paymentSchema=new Schema({
    gymId:   {type:Schema.Types.ObjectId, ref:"gym", required:true, index:true},
    memberId:{type:Schema.Types.ObjectId, ref:"user", required:true, index:true},
    planId:  {type:Schema.Types.ObjectId, ref:"plan", required: true},
    planName:{ type: String, required: true },
    amount:  { type: Number, required: true, min: 0 },
    method:  { type: String, enum: ["CASH", "UPI", "CARD", "ONLINE"], required: true },
    status:   { type: String, enum: ["PENDING", "PAID", "FAILED", "REFUNDED"], default: "PAID" },
    periodStart: Date,                              // membership period this payment covers
    periodEnd:   Date,
    recordedBy:  { type: Schema.Types.ObjectId, ref: "user" },  // which admin/owner entered it
     gatewayOrderId: { type: String, index: true },  // Razorpay order id, created before the member pays
    gatewayRef:  String,                            // Razorpay payment id, later  
    paidAt:   { type: Date, default: Date.now }, 
},{ timestamps: true });

const Payment=model("payment",paymentSchema);

module.exports=Payment;