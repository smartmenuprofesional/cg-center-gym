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
    assignedTrainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    positionTitle: { type: String, default: "" },
    permissions: {
      canCreateRoutines: { type: Boolean, default: false },
      canGivePoints: { type: Boolean, default: false },
      canManageStock: { type: Boolean, default: false },
      canRegisterClients: { type: Boolean, default: false },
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
    // Aceptación de Bases y Condiciones Legales
    acceptedTermsAt: { type: Date, default: null },
    // Resguardo histórico en caso de eliminación del perfil
    isDeleted: { type: Boolean, default: false },
    backupDni: { type: String, default: "" },
    backupEmail: { type: String, default: "" },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: String, default: "" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", userSchema);
