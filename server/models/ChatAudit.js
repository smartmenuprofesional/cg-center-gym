const mongoose = require("mongoose");

const chatAuditSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ["client_staff", "staff_chat", "community_post"],
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderName: { type: String, default: "" },
    senderRole: { type: String, default: "" },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    recipientName: { type: String, default: "" },
    targetRole: { type: String, default: "" },
    body: { type: String, default: "" },
    image: {
      url: { type: String, default: "" },
      public_id: { type: String, default: "" },
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true },
);

// Autodestrucción en MongoDB a los 7 días
chatAuditSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("ChatAudit", chatAuditSchema);
