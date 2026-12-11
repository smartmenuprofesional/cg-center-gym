const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["product_sale", "point_redeem", "promo_bonus"],
      required: true,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    quantity: { type: Number, default: 1, min: 1 },
    description: { type: String, required: true },
    amountARS: { type: Number, default: 0 },
    pointsDelta: { type: Number, default: 0 },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Transaction", transactionSchema);
