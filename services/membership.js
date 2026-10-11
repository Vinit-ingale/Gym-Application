const { Types } = require("mongoose");
const Plan = require("../models/plan");
const Payment = require("../models/payment");
const User = require("../models/user");

const DAY_MS = 24 * 60 * 60 * 1000;
const PAYMENT_METHODS = ["CASH", "UPI", "CARD"];

function httpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

/**
 * Assign or renew a membership plan and record the payment.
 * targetRole decides WHO may be changed by the caller:
 *   - /gym/members/:id/membership  -> "MEMBER" (admins can never touch other admins or themselves)
 *   - /owner/admins/:id/membership -> "ADMIN"  (only the owner can give an admin a plan)
 */
async function assignMembership({ gymId, userId, targetRole, planId, method, recordedBy }) {
    if (!PAYMENT_METHODS.includes(method)) throw httpError(400, "Choose a payment method");
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(planId)) {
        throw httpError(400, "Invalid request");
    }

    const plan = await Plan.findOne({ _id: planId, gymId, isActive: true });
    if (!plan) throw httpError(400, "Invalid plan");

    const member = await User.findOne({ _id: userId, gymId, role: targetRole });
    if (!member) throw httpError(404, "User not found");

    const now = new Date();
    // renewing early starts from the old expiry, so no paid days are lost
    const start = member.membershipExpiry && member.membershipExpiry > now ? member.membershipExpiry : now;
    const end = new Date(start.getTime() + plan.durationDays * DAY_MS);

    member.membershipPlan = plan.name;
    member.membershipExpiry = end;
    await member.save();

    await Payment.create({
        gymId,
        memberId: member._id,
        planId: plan._id,
        planName: plan.name,
        amount: plan.price,            // always from the plan, never from the form
        method,
        status: "PAID",
        periodStart: start,
        periodEnd: end,
        recordedBy,                    // who entered it (admin / owner)
        paidAt: now,
    });

    return { member, plan, start, end };
}

module.exports = { assignMembership, PAYMENT_METHODS };