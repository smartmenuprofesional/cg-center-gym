const mongoose = require("mongoose");

const routineSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true }, // Ej: "Día 1 - Tren Superior"
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    exercises: [
      {
        name: { type: String, required: true, trim: true },
        sets: { type: String, default: "4" },
        reps: { type: String, default: "12" },
        weight: { type: String, default: "" },
        notes: { type: String, default: "" },
        machineImage: {
          url: { type: String, default: "" },
          public_id: { type: String, default: "" },
        },
        completed: { type: Boolean, default: false },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Routine", routineSchema);
