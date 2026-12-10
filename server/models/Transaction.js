const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        "membership",
        "membership_partial",
        "product_sale",
        "point_redeem",
        "promo_bonus",
      ],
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
    description: { type: String, required: true },
    amountARS: { type: Number, default: 0 },
    pointsDelta: { type: Number, default: 0 },
    onTimeBonus: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Transaction", transactionSchema);
