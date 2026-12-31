const mongoose = require("mongoose");

const siteConfigSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "main" },
    gymName: { type: String, default: "CG Center Gym" },
    address: {
      type: String,
      default: "Av. Roca 523 · San Miguel de Tucumán",
    },
    instagramUrl: {
      type: String,
      default: "https://www.instagram.com/cgcentergym/",
    },
    whatsappNumber: { type: String, default: "3816910675" },
    hoursWeekdays: { type: String, default: "06:00 a 00:00 hs" },
    hoursSaturday: { type: String, default: "09:00 a 21:00 hs" },
    themeColor: { type: String, default: "lime" },
    logoUrl: { type: String, default: "" },
    logoPublicId: { type: String, default: "" },
    heroTitle: { type: String, default: "COMENZÁ AHORA EL CAMBIO" },
    heroSubtitle: {
      type: String,
      default:
        "Sala completa de musculación con instructores incluidos todo el día, clases grupales de Funcional, duchas equipadas y rutinas digitales con foto de cada máquina.",
    },
    heroGallery: [
      {
        url: { type: String, required: true },
        public_id: { type: String, default: "" },
        caption: { type: String, default: "" },
      },
    ],
    galleryInitialized: { type: Boolean, default: false },
    plans: [
      {
        name: { type: String, required: true },
        price: { type: String, required: true },
        detail: { type: String, default: "" },
        highlight: { type: Boolean, default: false },
      },
    ],
    announcementBanner: {
      active: { type: Boolean, default: false },
      type: {
        type: String,
        enum: ["lime", "amber", "red", "sky"],
        default: "lime",
      },
      badge: { type: String, default: "" },
      title: { type: String, default: "" },
      subtitle: { type: String, default: "" },
      expiresAt: { type: Date, default: null },
    },
    specialClassPromo: {
      active: { type: Boolean, default: false },
      title: { type: String, default: "" },
      schedule: { type: String, default: "" },
      price: { type: String, default: "" },
      expiresAt: { type: Date, default: null },
    },
    publicNotices: [
      {
        active: { type: Boolean, default: true },
        type: {
          type: String,
          enum: ["lime", "amber", "red", "sky"],
          default: "sky",
        },
        badge: { type: String, default: "" },
        title: { type: String, required: true },
        subtitle: { type: String, default: "" },
        price: { type: String, default: "" },
        eventDate: { type: String, default: "" },
        eventTime: { type: String, default: "" },
        expiresAt: { type: Date, default: null },
      },
    ],
    // Espacios de publicidad externa en Comunidad (1 a 4)
    communityAds: [
      {
        slot: { type: Number, required: true },
        imageUrl: { type: String, required: true },
        publicId: { type: String, default: "" },
        linkUrl: { type: String, default: "" },
      },
    ],
    // Control de inicio oficial, nombre, premios y fecha límite del Ranking Anual
    annualRankingStarted: { type: Boolean, default: false },
    annualRankingStartedAt: { type: Date, default: null },
    annualChallengeTitle: { type: String, default: "" },
    annualChallengePrize: { type: String, default: "" },
    annualChallengeEndDate: { type: String, default: "" },
    // Respaldos automáticos generados antes de cada inicio o reseteo a 0
    rankingBackups: [
      {
        createdAt: { type: Date, default: Date.now },
        reason: { type: String, default: "" },
        triggeredBy: { type: String, default: "Administración" },
        entries: [
          {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            name: { type: String, default: "" },
            dni: { type: String, default: "" },
            weekly: { type: Number, default: 0 },
            monthly: { type: Number, default: 0 },
            annual: { type: Number, default: 0 },
            redeemable: { type: Number, default: 0 },
            total: { type: Number, default: 0 },
          },
        ],
      },
    ],
    // Reglas de puntos configurables por acciones de redes, clases y muro
    pointsConfig: {
      onTimeRenewal: { type: Number, default: 100 },
      googleReview: { type: Number, default: 50 },
      igStory: { type: Number, default: 10 },
      classBooking: { type: Number, default: 15 },
      communityPost: { type: Number, default: 20 },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("SiteConfig", siteConfigSchema);
