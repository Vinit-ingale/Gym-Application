const {createHmac,randomBytes}=require("crypto")
const {Schema,model}=require("mongoose") ;


const userSchema=new Schema({
    gymId:{
        type:Schema.Types.ObjectId,
        ref:"gym",
        required:true,
        index:true
    },
    name:{
        type:String,
        required:true,
    },
    email:{
        type:String,
        required:true,
        unique:true,
        lowercase: true,
        trim: true,
    },
    phone:{
        type:String,
        unique:true,
        required:true,
    },
    salt:{
        type:String,
    },
    password:{
        type:String,
        required:true
    },
    role:{
        type:String,
        enum:["MEMBER","ADMIN","OWNER"],
        default:"MEMBER"
    },
    isActive:{
        type:Boolean,
        default:true
    },
    membershipPlan:{ 
        type: String,
         default: null 
    },  
    membershipExpiry:{
         type: Date, 
         default: null 
    },
},{timestamps:true}
);

userSchema.pre('save',async function (){
    const user=this;

    if(!user.isModified("password")) return ;

    const salt=randomBytes(16).toString();
    const hashedpassword=createHmac("sha256",salt)
    .update(user.password)
    .digest("hex")

    this.salt=salt;
    this.password=hashedpassword;
})

userSchema.static('matchPassword',async function (email,password){
    const user = await this.findOne({email});
    if(!user) throw new Error("User Not Found");

    const salt=user.salt;
    const hashedPassword=user.password;

    const userProvidedHash=createHmac("sha256",salt)
    .update(password)
    .digest("hex");  

    if(hashedPassword!==userProvidedHash)throw new Error("password Incorrect");
    if(!user.isActive) throw new Error("Account Disabled")

    return user
})

const User=model('user',userSchema);

module.exports=User;