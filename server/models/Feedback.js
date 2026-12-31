const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isAnonymous: { type: Boolean, default: false },
    category: {
      type: String,
      enum: ["sugerencia", "queja", "felicitacion", "instalaciones", "clases"],
      default: "sugerencia",
    },
    message: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Feedback", feedbackSchema);
