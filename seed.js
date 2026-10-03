const { connectToMongoDB } = require("./connect");
const Gym = require("./models/gym");
const User = require("./models/user");

(async () => {
  await connectToMongoDB(process.env.MONGODB ?? "mongodb://localhost:27017/myGym");

  const gym = await Gym.create({
    name: "My Gym",
    ownerName: "Owner Name",
    contactEmail: "gym@example.com",
    phone: "9999999999",
  });

  await User.create({
    gymId: gym._id,
    name: "Admin",
    email: "admin@example.com",
    phone: "8888888888",
    password: "ChangeMe123",
    role: "ADMIN",
  });


  await User.create({
    gymId: gym._id,
    name: "Member",
    email: "member@example.com",
    phone: "999999999",
    password: "admin123",
    role: "MEMBER",
  });


  console.log("Seeded gym,admin and member");
  process.exit(0);
})();