const mongoose = require("mongoose");

const machineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    muscleGroup: {
      type: String,
      enum: [
        "Piernas y Glúteos",
        "Espalda",
        "Pecho",
        "Hombros y Brazos",
        "Funcional y Core",
      ],
      default: "Piernas y Glúteos",
    },
    image: {
      url: { type: String, required: true },
      public_id: { type: String, required: true },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Machine", machineSchema);
