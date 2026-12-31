const mongoose = require("mongoose");

const machineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    muscleGroup: {
      type: String,
      enum: [
        "General",
        "Piernas y Glúteos",
        "Espalda",
        "Pecho",
        "Hombros y Brazos",
        "Funcional y Core",
      ],
      default: "General",
    },
    description: { type: String, default: "", trim: true },
    image: {
      url: { type: String, required: true },
      public_id: { type: String, required: true },
    },
    status: {
      type: String,
      enum: ["ok", "damaged", "maintenance"],
      default: "ok",
    },
    issueNote: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Machine", machineSchema);
