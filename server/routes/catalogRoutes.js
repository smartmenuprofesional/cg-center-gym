const express = require("express");
const multer = require("multer");
const SiteConfig = require("../models/SiteConfig");
const Machine = require("../models/Machine");
const Routine = require("../models/Routine");
const ClassSession = require("../models/ClassSession");
const Product = require("../models/Product");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");
const { cloudinary, subirImagenCloudinary } = require("../config/cloudinary");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const ORDEN_DIAS = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

const normalizarDia = (txt = "") =>
  String(txt)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const aMinutos = (hora = "00:00") => {
  const [h, m] = String(hora).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const ordenarClasesSemanal = (lista = []) =>
  [...lista].sort((a, b) => {
    const dA = ORDEN_DIAS[normalizarDia(a.dayOfWeek)] || 99;
    const dB = ORDEN_DIAS[normalizarDia(b.dayOfWeek)] || 99;
    if (dA !== dB) return dA - dB;
    return aMinutos(a.startTime) - aMinutos(b.startTime);
  });

const FOTOS_INICIALES = [
  { url: "/frente-cerca.jpg", caption: "CG Center Gym · Av. Roca 523" },
  { url: "/frente-intermedio.jpg", caption: "Sala de Musculación" },
  { url: "/frente-lejos.jpg", caption: "Instalaciones Completas" },
];

const PLANES_INICIALES = [
  {
    name: "Quincena",
    price: "$37.000",
    detail: "Acceso por 15 días · Musculación + Funcional",
    highlight: false,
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
    detail: "Pase combinado Musculación + Invictus Artes Marciales",
    highlight: false,
  },
  {
    name: "Promo 3 Meses",
    price: "$120.000",
    detail: "Pack trimestral con precio congelado",
    highlight: false,
  },
  {
    name: "Promo 6 Meses",
    price: "$280.000",
    detail: "Pack semestral pase libre",
    highlight: false,
  },
  {
    name: "Promo Anual",
    price: "$420.000",
    detail: "Todo el año ilimitado en CG Center Gym",
    highlight: false,
  },
];

const obtenerOCrearConfig = async () => {
  let config = await SiteConfig.findOne({ key: "main" });
  if (!config) {
    config = await SiteConfig.create({
      key: "main",
      galleryInitialized: true,
      heroGallery: FOTOS_INICIALES,
      plans: PLANES_INICIALES,
    });
  } else if (!config.galleryInitialized) {
    config.heroGallery =
      Array.isArray(config.heroGallery) && config.heroGallery.length > 0
        ? config.heroGallery
        : FOTOS_INICIALES;
    config.galleryInitialized = true;
    await config.save();
  }
  return config;
};

// Configuración pública completa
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

    const rawClasses = await ClassSession.find({ isActive: { $ne: false } })
      .populate("trainer", "name avatar positionTitle")
      .sort({ startTime: 1 });

    const classes = ordenarClasesSemanal(rawClasses);

    res.json({ ok: true, config: obj, classes });
  } catch (error) {
    console.error("Error en /catalog/public:", error);
    res.status(500).json({ error: "Error al cargar la portada pública." });
  }
});

// Actualizar textos, horarios o planes del Inicio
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
        "instagramUrl",
        "whatsappNumber",
        "plans",
        "announcementBanner",
        "specialClassPromo",
      ];

      campos.forEach((campo) => {
        if (req.body[campo] !== undefined) {
          if (campo === "plans" && Array.isArray(req.body.plans)) {
            config.plans = req.body.plans
              .filter((p) => p && String(p.name || "").trim())
              .map((p) => ({
                name: String(p.name).trim(),
                price: String(p.price || "").trim(),
                detail: String(p.detail || p.subtitle || "").trim(),
                highlight: Boolean(p.highlight),
              }));
          } else {
            config[campo] = req.body[campo];
          }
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
        expiresAt = new Date(`${eventDate}T${horaStr}:00-03:00`);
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
// MÁQUINAS Y ELEMENTOS CON FOTO (alta/edición/baja: solo admin y superadmin)
// =========================================================
router.get("/machines", protect, async (req, res) => {
  try {
    const machines = await Machine.find({ isActive: { $ne: false } }).sort({
      muscleGroup: 1,
      name: 1,
    });
    res.json({ ok: true, machines });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar máquinas." });
  }
});

router.post(
  "/machines",
  protect,
  authorizeRoles("admin", "superadmin"),
  upload.single("imagen"),
  async (req, res) => {
    try {
      const { name, muscleGroup, description } = req.body;
      if (!name || !String(name).trim() || !req.file) {
        return res
          .status(400)
          .json({ error: "Nombre y foto de la máquina son obligatorios." });
      }

      const subida = await subirImagenCloudinary(req.file.buffer, "maquinas");
      const machine = await Machine.create({
        name: String(name).trim(),
        muscleGroup: String(muscleGroup || "General").trim() || "General",
        description: String(description || "").trim(),
        image: { url: subida.secure_url, public_id: subida.public_id },
      });

      res.status(201).json({ ok: true, machine });
    } catch (error) {
      console.error("Error guardando máquina:", error);
      res.status(500).json({ error: "No se pudo guardar la máquina." });
    }
  },
);

// Editar nombre, grupo muscular, descripción y/o reemplazar foto de una máquina
router.put(
  "/machines/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  upload.single("imagen"),
  async (req, res) => {
    try {
      const machine = await Machine.findById(req.params.id);
      if (!machine || machine.isActive === false) {
        return res.status(404).json({ error: "Máquina no encontrada." });
      }

      const { name, muscleGroup, description } = req.body;
      if (name !== undefined && String(name).trim()) {
        machine.name = String(name).trim();
      }
      if (muscleGroup !== undefined && String(muscleGroup).trim()) {
        machine.muscleGroup = String(muscleGroup).trim();
      }
      if (description !== undefined) {
        machine.description = String(description).trim();
      }

      if (req.file) {
        const oldPublicId = machine.image?.public_id;
        const subida = await subirImagenCloudinary(req.file.buffer, "maquinas");
        machine.image = { url: subida.secure_url, public_id: subida.public_id };

        if (oldPublicId) {
          const enUsoEnRutina = await Routine.exists({
            isActive: true,
            "exercises.machineImage.public_id": oldPublicId,
          });
          if (!enUsoEnRutina) {
            await cloudinary.uploader.destroy(oldPublicId).catch(() => {});
          }
        }
      }

      await machine.save();
      res.json({ ok: true, machine });
    } catch (error) {
      console.error("Error actualizando máquina:", error);
      res.status(500).json({ error: "No se pudo actualizar la máquina." });
    }
  },
);

// Reporte de estado operativo (dañada / mantenimiento / ok)
router.put(
  "/machines/:id/status",
  protect,
  authorizeRoles("admin", "superadmin", "employee", "trainer", "maintenance"),
  async (req, res) => {
    try {
      const { status, issueNote } = req.body;
      const permitidos = ["ok", "damaged", "maintenance"];
      if (!permitidos.includes(status)) {
        return res.status(400).json({ error: "Estado inválido." });
      }

      const machine = await Machine.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            status,
            issueNote: status === "ok" ? "" : String(issueNote || "").trim(),
          },
        },
        { new: true },
      );

      if (!machine) {
        return res.status(404).json({ error: "Máquina no encontrada." });
      }

      res.json({ ok: true, machine });
    } catch (error) {
      res
        .status(500)
        .json({ error: "Error al actualizar estado de la máquina." });
    }
  },
);

router.delete(
  "/machines/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const machine = await Machine.findById(req.params.id);
      if (!machine) {
        return res.status(404).json({ error: "Máquina no encontrada." });
      }

      // Evita dejar miniaturas rotas en rutinas activas que ya copiaron esa foto
      if (machine.image?.public_id) {
        const enUsoEnRutina = await Routine.exists({
          isActive: true,
          "exercises.machineImage.public_id": machine.image.public_id,
        });
        if (!enUsoEnRutina) {
          await cloudinary.uploader
            .destroy(machine.image.public_id)
            .catch(() => {});
        }
      }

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
    const products = await Product.find({ isActive: { $ne: false } }).sort({
      name: 1,
    });
    res.json({ ok: true, products });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar productos." });
  }
});

module.exports = router;
