const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetRole: {
      type: String,
      enum: [
        "all",
        "staff",
        "trainer",
        "employee",
        "maintenance",
        "client",
        "admin",
        "direct",
      ],
      default: "direct",
    },
    recipients: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    subject: { type: String, trim: true, default: "" },
    body: { type: String, trim: true, default: "" },
    image: {
      url: { type: String, default: "" },
      public_id: { type: String, default: "" },
    },
    allowReply: { type: Boolean, default: true },
    isPopup: { type: Boolean, default: false },
    popupDismissed: { type: Boolean, default: false },
    clearedByAdmin: { type: Boolean, default: false },
    hiddenFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    replies: [
      {
        sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        body: { type: String, trim: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Message", messageSchema);
