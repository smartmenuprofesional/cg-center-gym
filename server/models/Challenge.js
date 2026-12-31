const mongoose = require("mongoose");

const challengeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    period: {
      type: String,
      enum: ["weekly", "monthly", "annual"],
      required: true,
    },
    prize: { type: String, required: true, trim: true },
    prizes: [
      {
        rank: { type: Number, required: true },
        prize: { type: String, required: true, trim: true },
      },
    ],
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["active", "completed"],
      default: "active",
    },
    winner: {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      name: { type: String, default: "" },
      points: { type: Number, default: 0 },
      closedAt: { type: Date, default: null },
    },
    winners: [
      {
        rank: { type: Number, required: true },
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          default: null,
        },
        name: { type: String, default: "" },
        points: { type: Number, default: 0 },
        prize: { type: String, default: "" },
        closedAt: { type: Date, default: null },
      },
    ],
  },
  { timestamps: true },
);

module.exports = mongoose.model("Challenge", challengeSchema);
