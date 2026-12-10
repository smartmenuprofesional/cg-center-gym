const express = require("express");
const multer = require("multer");
const SiteConfig = require("../models/SiteConfig");
const Machine = require("../models/Machine");
const ClassSession = require("../models/ClassSession");
const Product = require("../models/Product");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");
const { subirImagenCloudinary } = require("../config/cloudinary");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const obtenerOCrearConfig = async () => {
  let config = await SiteConfig.findOne({ key: "main" });
  if (!config) {
    config = await SiteConfig.create({
      key: "main",
      plans: [
        {
          name: "Quincena",
          price: "$37.000",
          detail: "Acceso por 15 días · Musculación + Funcional",
        },
        {
          name: "Cuota Mensual",
          price: "$45.000",
          detail:
            "Efectivo / Transferencia ($47.000 lista) · Musculación + Funcional",
          highlight: true,
        },
        {
          name: "Gym + Artes Marciales",
          price: "$80.000",
          detail: "Pase combinado Musculación + todas las Artes Marciales",
        },
        {
          name: "Promo 3 Meses",
          price: "$120.000",
          detail: "Abono trimestral promocional",
        },
        {
          name: "Promo 6 Meses",
          price: "$280.000",
          detail: "Abono semestral promocional",
        },
        {
          name: "Promo Anual",
          price: "$420.000",
          detail: "Todo el año entrenando al mejor precio",
        },
      ],
    });
  }
  return config;
};

// Configuración pública completa (filtra carteles vencidos y trae todas las clases activas)
router.get("/public", async (req, res) => {
  try {
    const config = await obtenerOCrearConfig();
    const ahora = new Date();
    const obj = config.toObject();

    if (
      obj.announcementBanner?.expiresAt &&
      new Date(obj.announcementBanner.expiresAt) <= ahora
    ) {
      obj.announcementBanner.active = false;
    }

    if (
      obj.specialClassPromo?.expiresAt &&
      new Date(obj.specialClassPromo.expiresAt) <= ahora
    ) {
      obj.specialClassPromo.active = false;
    }

    obj.publicNotices = (obj.publicNotices || []).filter(
      (n) => n.active && (!n.expiresAt || new Date(n.expiresAt) > ahora),
    );

    const classes = await ClassSession.find({ isActive: { $ne: false } })
      .populate("trainer", "name positionTitle avatar")
      .populate("bookedUsers", "name avatar")
      .populate("dateBookings.user", "name avatar dni")
      .sort({ dayOfWeek: 1, startTime: 1 });

    res.json({ ok: true, config: obj, classes });
  } catch (error) {
    console.error("Error en /catalog/public:", error);
    res.status(500).json({ error: "Error al cargar la portada pública." });
  }
});

// Actualizar textos, branding o carteles
router.put(
  "/public",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const config = await obtenerOCrearConfig();
      const campos = [
        "themeColor",
        "heroTitle",
        "heroSubtitle",
        "address",
        "hoursWeekdays",
        "hoursSaturday",
        "plans",
        "announcementBanner",
        "specialClassPromo",
      ];

      campos.forEach((campo) => {
        if (req.body[campo] !== undefined) {
          config[campo] = req.body[campo];
        }
      });

      await config.save();
      res.json({ ok: true, config });
    } catch (error) {
      res.status(500).json({ error: "Error al actualizar la portada." });
    }
  },
);

// Agregar nuevo cartel o evento público
router.post(
  "/public/notices",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const { type, badge, title, subtitle, price, eventDate, eventTime } =
        req.body;
      if (!title || !title.trim()) {
        return res.status(400).json({ error: "El título es obligatorio." });
      }

      const config = await obtenerOCrearConfig();

      let expiresAt = null;
      if (eventDate) {
        const horaStr =
          eventTime && eventTime.trim() ? eventTime.trim() : "23:59";
        expiresAt = new Date(`${eventDate}T${horaStr}:00`);
      }

      config.publicNotices.unshift({
        active: true,
        type: type || "sky",
        badge: (badge || "").trim(),
        title: title.trim(),
        subtitle: (subtitle || "").trim(),
        price: (price || "").trim(),
        eventDate: eventDate || "",
        eventTime: eventTime || "",
        expiresAt,
      });

      await config.save();
      res.status(201).json({ ok: true, publicNotices: config.publicNotices });
    } catch (error) {
      res.status(500).json({ error: "No se pudo publicar el cartel." });
    }
  },
);

// Eliminar un cartel específico por su ID
router.delete(
  "/public/notices/:noticeId",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const config = await obtenerOCrearConfig();
      config.publicNotices = (config.publicNotices || []).filter(
        (n) => String(n._id) !== String(req.params.noticeId),
      );
      await config.save();
      res.json({ ok: true, publicNotices: config.publicNotices });
    } catch (error) {
      res.status(500).json({ error: "No se pudo eliminar el cartel." });
    }
  },
);

// =========================================================
// MÁQUINAS CON FOTO
// =========================================================
router.get("/machines", protect, async (req, res) => {
  try {
    const machines = await Machine.find().sort({ muscleGroup: 1, name: 1 });
    res.json({ ok: true, machines });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar máquinas." });
  }
});

router.post(
  "/machines",
  protect,
  authorizeRoles("admin", "superadmin", "trainer"),
  upload.single("imagen"),
  async (req, res) => {
    try {
      const { name, muscleGroup, description } = req.body;
      if (!name || !req.file) {
        return res
          .status(400)
          .json({ error: "Nombre y foto de la máquina son obligatorios." });
      }

      const subida = await subirImagenCloudinary(req.file.buffer, "maquinas");
      const machine = await Machine.create({
        name: name.trim(),
        muscleGroup: muscleGroup || "General",
        description: description || "",
        image: { url: subida.secure_url, public_id: subida.public_id },
      });

      res.status(201).json({ ok: true, machine });
    } catch (error) {
      res.status(500).json({ error: "No se pudo guardar la máquina." });
    }
  },
);

router.delete(
  "/machines/:id",
  protect,
  authorizeRoles("admin", "superadmin", "trainer"),
  async (req, res) => {
    try {
      await Machine.findByIdAndDelete(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "Error al eliminar máquina." });
    }
  },
);

// =========================================================
// PRODUCTOS DE CANTINA Y PREMIOS CANJEABLES
// =========================================================
router.get("/products", protect, async (req, res) => {
  try {
    const products = await Product.find().sort({ name: 1 });
    res.json({ ok: true, products });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar productos." });
  }
});

module.exports = router;
