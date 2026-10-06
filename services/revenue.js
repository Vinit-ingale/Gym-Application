const mongoose = require("mongoose");
const Payment = require("../models/payment");

async function totalRevenue(gymId){
const result = await Payment.aggregate([
    {
        $match:{
            gymId: new mongoose.Types.ObjectId(gymId)
        }
    },
    {
        $group:{
            _id:null,
            totalRevenue:{$sum:"$amount"}
        }
    }
])
  return result[0]?.totalRevenue || 0;
}

module.exports={
    totalRevenue
}