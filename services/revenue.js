const mongoose = require("mongoose");
const Payment = require("../models/payment");

async function totalRevenue(gymId) {
    const result = await Payment.aggregate([
        {
            $match: {
                gymId: new mongoose.Types.ObjectId(gymId),
                status: "PAID"
            }
        },
        {
            $group: {
                _id: null,
                totalRevenue: { $sum: "$amount" }
            }
        }
    ])
    return result[0]?.totalRevenue || 0;
}

async function monthlyRevenue (gymId,months = 6) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

    const rows = await Payment.aggregate([
        {
            $match: {
                gymId: new mongoose.Types.ObjectId(gymId),
                status: "PAID",
                paidAt: { $gte: start  }

            }
        },
        {
            $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$paidAt", timezone: "Asia/Kolkata" } },
                total: { $sum: "$amount" }
            }

        },
        { $sort: { _id: 1 } }
    ])

    // e.g. { "2026-09": 2000, "2026-10": 4000 }
    const map = {};
    rows.forEach((r) => (map[r._id] = r.total));

    // fill months that have no payments with 0
    const labels = [];
    const values = [];
    for (let i = 0; i < months; i++) {
        const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        labels.push(d.toLocaleString("en-IN", { month: "short", year: "2-digit" }));
        values.push(map[key] || 0);
    }

    return { labels, values };
}

async function yearlyRevenue(gymId, years=5){
  const currentYear = new Date().getFullYear();
  const startYear = currentYear - (years - 1);
  const start = new Date(startYear, 0, 1);

  const rows = await Payment.aggregate([
    {
      $match: {
        gymId: new mongoose.Types.ObjectId(gymId),
        status: "PAID",
        paidAt: { $gte: start },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: "%Y", date: "$paidAt", timezone: "Asia/Kolkata" } },
        total: { $sum: "$amount" },
      },
    },
  ]);

  // e.g. { "2025": 12000, "2026": 30000 }
  const map = {};
  rows.forEach((r) => (map[r._id] = r.total));

  const labels = [];
  const values = [];
  for (let y = startYear; y <= currentYear; y++) {
    labels.push(String(y));
    values.push(map[String(y)] || 0);
  }

  return { labels, values };
}

async function revenueByMethod(gymId){
const rows=await Payment.aggregate([
    {
        $match:{
            gymId:new mongoose.Types.ObjectId(gymId),
            status:"PAID",
        },

    },
    {
        $group:{
            _id:"$method",
            total:{$sum:"$amount"},
            count:{$sum:1}
        }
    },
     { $sort: { total: -1 } },
]);

return {
    labels: rows.map((r) => r._id),
    values: rows.map((r) => r.total),
    counts: rows.map((r) => r.count),
}
}

async function recentPayments(gymId, limit = 10) {
  return Payment.find({
    gymId: new mongoose.Types.ObjectId(gymId),
    status: "PAID",
  })
    .sort({ paidAt: -1 })
    .limit(limit)
    .populate("memberId", "name")
    .populate("recordedBy", "name role");
}




module.exports = {
    totalRevenue,
    monthlyRevenue ,
    yearlyRevenue,
    revenueByMethod,
    recentPayments
}

