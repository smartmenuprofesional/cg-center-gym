const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    dni: { type: String, trim: true, unique: true, sparse: true },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      unique: true,
      sparse: true,
    },
    phone: { type: String, trim: true, default: "" },
    password: { type: String, required: true },
    avatar: {
      url: { type: String, default: "" },
      public_id: { type: String, default: "" },
    },
    role: {
      type: String,
      enum: [
        "client",
        "trainer",
        "employee",
        "maintenance",
        "admin",
        "superadmin",
      ],
      default: "client",
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved",
    },
    positionTitle: { type: String, default: "" },
    permissions: {
      canCreateRoutines: { type: Boolean, default: false },
      canGivePoints: { type: Boolean, default: false },
    },
    workSchedule: {
      days: {
        type: [String],
        default: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
      },
      startTime: { type: String, default: "06:00" },
      endTime: { type: String, default: "23:59" },
      shiftLabel: { type: String, default: "" },
    },
    membership: {
      status: { type: String, enum: ["active", "due"], default: "due" },
      plan: { type: String, default: "Pase Libre Mensual" },
      planPrice: { type: Number, default: 45000 },
      paidAmount: { type: Number, default: 0 },
      balanceDue: { type: Number, default: 0 },
      creditBalance: { type: Number, default: 0 }, // Saldo a favor si paga de más
      dueDate: { type: Date, default: null },
      graceClassesUsed: { type: Number, default: 0 },
    },
    points: {
      weekly: { type: Number, default: 0 },
      monthly: { type: Number, default: 0 },
      annual: { type: Number, default: 0 },
      redeemable: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    promoTracking: {
      googleReviewClaimed: { type: Boolean, default: false },
      igStoryDates: { type: [String], default: [] },
      clapLog: {
        date: { type: String, default: "" },
        count: { type: Number, default: 0 },
      },
      postLog: {
        date: { type: String, default: "" },
        count: { type: Number, default: 0 },
      },
    },
    renewalHistory: [
      {
        paidAt: Date,
        year: Number,
        month: Number,
        plan: String,
        amount: Number,
        isPartial: { type: Boolean, default: false },
        onTime: Boolean,
        pointsAwarded: Number,
      },
    ],
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", userSchema);
