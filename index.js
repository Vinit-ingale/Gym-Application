require("dotenv").config();

const express=require("express");
const path=require("path");
const { connectToMongoDB } = require("./connect");

const authRouter = require("./routes/auth");
const memberRouter=require('./routes/member')
const gymRouter=require('./routes/gym');
const ownerRouter=require('./routes/owner');

const cookieParser = require("cookie-parser");
const { checkForAuthenticationCookie } = require("./middleware/authentication");

const app=express();
const PORT=5000;

connectToMongoDB(process.env.MONGODB ?? "mongodb://localhost:27017/myGym").then(() =>
  console.log("Mongodb connected")
);

app.use(express.urlencoded({ extended: true })); // parses form POST data
app.use(express.json()); 
app.use(cookieParser())
app.use(checkForAuthenticationCookie("token"))

app.set("view engine","ejs");
app.set("views",path.resolve("./views"));

app.get('/',(req,res)=>{
    res.render("home")
})

app.use('/',authRouter);
app.use('/member',memberRouter);
app.use('/gym',gymRouter);
app.use('/owner',ownerRouter);

app.listen(PORT,()=>console.log("server Started At Port:"+PORT));
