const mongoose = require("mongoose");

const classSessionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["funcional", "stretching", "kick", "boxeo", "musculacion", "otro"],
      default: "funcional",
    },
    dayOfWeek: {
      type: String,
      enum: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
      required: true,
    },
    startDate: { type: String, default: "" }, // "YYYY-MM-DD"
    endDate: { type: String, default: "" }, // "YYYY-MM-DD"
    recurrenceType: {
      type: String,
      enum: ["once", "weekly", "monthly", "annual"],
      default: "weekly",
    },
    recurrenceMonths: { type: Number, default: 1 },
    price: { type: String, default: "" }, // Opcional (ej: "$5.000" o "Incluido")
    startTime: { type: String, required: true }, // "HH:mm"
    endTime: { type: String, default: "" },
    notes: { type: String, default: "" },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    maxCapacity: { type: Number, default: 15 },
    bookedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    dateBookings: [
      {
        date: { type: String, required: true }, // "YYYY-MM-DD"
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        pointsAwarded: { type: Number, default: 0 },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

classSessionSchema
  .virtual("capacity")
  .get(function () {
    return this.maxCapacity;
  })
  .set(function (val) {
    this.maxCapacity = Number(val) || 15;
  });

module.exports =
  mongoose.models.ClassSession ||
  mongoose.model("ClassSession", classSessionSchema);
