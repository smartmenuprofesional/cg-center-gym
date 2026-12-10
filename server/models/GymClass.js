const mongoose = require("mongoose");

const gymClassSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["funcional", "kick", "boxeo", "musculacion", "stretching", "otro"],
      default: "funcional",
    },
    dayOfWeek: {
      type: String,
      enum: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
      required: true,
    },
    date: { type: String, default: "" }, // Formato YYYY-MM-DD para fechas puntuales o recurrentes
    startTime: { type: String, required: true }, // Ej: "09:00"
    endTime: { type: String, default: "" },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    price: { type: Number, default: 0 }, // 0 = incluida en el abono
    maxCapacity: { type: Number, default: 15 },
    bookedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports =
  mongoose.models.GymClass || mongoose.model("GymClass", gymClassSchema);
