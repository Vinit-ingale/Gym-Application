const { Types } = require("mongoose");
const Gym = require("../models/gym");
const User = require("../models/user");
const Plan = require("../models/plan");


async function getAdminDashboardData(gymId){
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const base = { gymId, role: "MEMBER" };

     const [gym, total, active, expiringSoon, expired, noPlan, expiringList, recentMembers, plans] =
        await Promise.all([
            Gym.findById(gymId),
            User.countDocuments(base),
            User.countDocuments({ ...base, membershipExpiry: { $gt: now } }),
            User.countDocuments({ ...base, membershipExpiry: { $gt: now, $lte: in7Days } }),
            User.countDocuments({ ...base, membershipExpiry: { $lte: now } }),
            User.countDocuments({ ...base, membershipExpiry: null }),
            User.find({ ...base, membershipExpiry: { $gt: now, $lte: in7Days } })
                .select("name phone membershipPlan membershipExpiry")
                .sort({ membershipExpiry: 1 }).limit(8),
            User.find(base).select("name membershipPlan createdAt")
                .sort({ createdAt: -1 }).limit(5),
            Plan.find({ gymId, isActive: true }).sort({ durationDays: 1 }),
        ]);

          // members per plan (for the plan breakdown card)
    const planCounts = await User.aggregate([
        { $match: { gymId: new Types.ObjectId(gymId), role: "MEMBER", membershipExpiry: { $gt: now } } },
        { $group: { _id: "$membershipPlan", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ]);

    return  {
    gymName: gym?.name, gym,
    stats: { total, active, expiringSoon, expired, noPlan },
    expiringList, recentMembers, planCounts, planCount: plans.length,
  };

}

module.exports = { getAdminDashboardData };