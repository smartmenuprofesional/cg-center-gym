const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["bebidas", "suplementos", "indumentaria", "otro"],
      default: "suplementos",
    },
    stock: { type: Number, default: 0, min: 0 },
    price: { type: Number, required: true, min: 0 },
    pointsAwarded: { type: Number, default: 0, min: 0 },
    isRedeemable: { type: Boolean, default: false },
    redeemCostPoints: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Product", productSchema);
