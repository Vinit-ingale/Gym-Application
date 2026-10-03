const JWT=require("jsonwebtoken");


const secret=process.env.JWT_SECRET;
if (!secret) throw new Error("JWT_SECRET is not set");

function createTokenForUser(user){
    const payLoad={
        _id:user._id,
        gymId:user.gymId,
        email:user.email,
        role:user.role
    };

    const token=JWT.sign(payLoad,secret,{expiresIn:"8h"});
    return token;
}

function validateToken(token){
    const payLoad=JWT.verify(token,secret);
    return payLoad;
}

module.exports={
    createTokenForUser,
    validateToken
}