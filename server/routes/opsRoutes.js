const express = require("express");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const XLSX = require("xlsx");
const User = require("../models/User");
const Product = require("../models/Product");
const Transaction = require("../models/Transaction");
const Message = require("../models/Message");
const Post = require("../models/Post");
const Challenge = require("../models/Challenge");
const Feedback = require("../models/Feedback");
const SiteConfig = require("../models/SiteConfig");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");
const { cloudinary, subirImagenCloudinary } = require("../config/cloudinary");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const normalizarDni = (valor) => String(valor || "").replace(/\D/g, "");

const sumarPuntosGlobales = (userDoc, pts) => {
  if (!userDoc.points) {
    userDoc.points = {
      weekly: 0,
      monthly: 0,
      annual: 0,
      redeemable: 0,
      total: 0,
    };
  }
  userDoc.points.weekly = (userDoc.points.weekly || 0) + pts;
  userDoc.points.monthly = (userDoc.points.monthly || 0) + pts;
  userDoc.points.annual = (userDoc.points.annual || 0) + pts;
  userDoc.points.redeemable = (userDoc.points.redeemable || 0) + pts;
  userDoc.points.total = (userDoc.points.total || 0) + pts;
};
const puedeGestionarCatalogo = (user) =>
  ["admin", "superadmin"].includes(user.role) ||
  Boolean(user.permissions?.canManageStock || user.permissions?.canGivePoints);

const obtenerReglasPuntos = async () => {
  const config = await SiteConfig.findOne({ key: "main" }).lean();
  return {
    annualRankingStarted: Boolean(config?.annualRankingStarted),
    googleReview: config?.pointsConfig?.googleReview ?? 50,
    igStory: config?.pointsConfig?.igStory ?? 10,
    classBooking: config?.pointsConfig?.classBooking ?? 15,
    communityPost: config?.pointsConfig?.communityPost ?? 20,
  };
};

// Guarda copia de seguridad completa de los puntos de todos los socios antes de resetear
const guardarRespaldoRanking = async (reason, triggeredByName) => {
  const socios = await User.find({ role: "client", isDeleted: { $ne: true } })
    .select("name dni points")
    .sort({ "points.annual": -1, "points.total": -1, name: 1 })
    .lean();

  const entries = socios.map((s) => ({
    userId: s._id,
    name: s.name || "Socio",
    dni: s.dni || "",
    weekly: s.points?.weekly || 0,
    monthly: s.points?.monthly || 0,
    annual: s.points?.annual || 0,
    redeemable: s.points?.redeemable || 0,
    total: s.points?.total || 0,
  }));

  await SiteConfig.findOneAndUpdate(
    { key: "main" },
    {
      $push: {
        rankingBackups: {
          $each: [
            {
              createdAt: new Date(),
              reason,
              triggeredBy: triggeredByName || "Administración",
              entries,
            },
          ],
          $slice: -20,
        },
      },
    },
    { upsert: true },
  );
};

// Calcula tabla de posiciones de un desafío exclusivamente desde su fecha de creación hasta su cierre
const calcularRankingDesafio = async (challengeDoc) => {
  const inicio = new Date(challengeDoc.createdAt);
  const fin = new Date(challengeDoc.endDate);

  const resultados = await Transaction.aggregate([
    {
      $match: {
        createdAt: { $gte: inicio, $lte: fin },
        pointsDelta: { $gt: 0 },
      },
    },
    {
      $group: {
        _id: "$client",
        challengePoints: { $sum: "$pointsDelta" },
      },
    },
    { $sort: { challengePoints: -1 } },
    { $limit: 50 },
  ]);

  if (resultados.length === 0) return [];

  const userIds = resultados.map((r) => r._id);
  const socios = await User.find({
    _id: { $in: userIds },
    role: "client",
    isDeleted: { $ne: true },
  })
    .select("name avatar")
    .lean();

  const mapaSocios = new Map(socios.map((s) => [String(s._id), s]));

  return resultados
    .map((r) => {
      const socio = mapaSocios.get(String(r._id));
      if (!socio) return null;
      return {
        _id: socio._id,
        name: socio.name,
        avatar: socio.avatar,
        points: r.challengePoints,
      };
    })
    .filter(Boolean);
};

// =========================================================
// 0. INICIO Y REINICIO DEL RANKING ANUAL (CON CONTRASEÑA Y RESPALDO)
// =========================================================
router.post(
  "/ranking/start",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const { password } = req.body;
      if (!password || !String(password).trim()) {
        return res.status(400).json({
          error: "Ingresá tu contraseña de Administración para confirmar.",
        });
      }

      const adminUser = await User.findById(req.user._id);
      const claveValida = await bcrypt.compare(
        String(password),
        adminUser.password,
      );
      if (!claveValida) {
        return res.status(401).json({
          error: "Contraseña incorrecta. No se realizaron cambios.",
        });
      }

      await guardarRespaldoRanking(
        "Inicio Oficial Tabla Anual (Reset a 0)",
        adminUser.name,
      );

      await User.updateMany(
        { role: "client", isDeleted: { $ne: true } },
        {
          $set: {
            "points.weekly": 0,
            "points.monthly": 0,
            "points.annual": 0,
            "points.redeemable": 0,
            "points.total": 0,
            "promoTracking.googleReviewClaimed": false,
            "promoTracking.igStoryDates": [],
          },
        },
      );

      const ahora = new Date();
      const config = await SiteConfig.findOneAndUpdate(
        { key: "main" },
        {
          $set: {
            annualRankingStarted: true,
            annualRankingStartedAt: ahora,
          },
        },
        { new: true, upsert: true },
      );

      res.json({
        ok: true,
        annualRankingStarted: true,
        annualRankingStartedAt: config.annualRankingStartedAt,
      });
    } catch (error) {
      res.status(500).json({ error: "No se pudo iniciar el Ranking Anual." });
    }
  },
);

router.post(
  "/ranking/reset",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const { password } = req.body;
      if (!password || !String(password).trim()) {
        return res.status(400).json({
          error: "Ingresá tu contraseña de Administración para confirmar.",
        });
      }

      const adminUser = await User.findById(req.user._id);
      const claveValida = await bcrypt.compare(
        String(password),
        adminUser.password,
      );
      if (!claveValida) {
        return res.status(401).json({
          error: "Contraseña incorrecta. No se borraron los puntos.",
        });
      }

      await guardarRespaldoRanking(
        "Reinicio / Pausa Tabla Anual a 0",
        adminUser.name,
      );

      await User.updateMany(
        { role: "client", isDeleted: { $ne: true } },
        {
          $set: {
            "points.weekly": 0,
            "points.monthly": 0,
            "points.annual": 0,
            "points.redeemable": 0,
            "points.total": 0,
            "promoTracking.googleReviewClaimed": false,
            "promoTracking.igStoryDates": [],
          },
        },
      );

      await SiteConfig.findOneAndUpdate(
        { key: "main" },
        {
          $set: {
            annualRankingStarted: false,
            annualRankingStartedAt: null,
          },
        },
        { new: true, upsert: true },
      );

      res.json({ ok: true, annualRankingStarted: false });
    } catch (error) {
      res.status(500).json({ error: "No se pudo reiniciar el Ranking Anual." });
    }
  },
);

// Restauración de respaldo de ranking desde SuperAdmin
router.post(
  "/super/ranking-backups/:backupId/restore",
  protect,
  authorizeRoles("superadmin"),
  async (req, res) => {
    try {
      const config = await SiteConfig.findOne({ key: "main" });
      if (!config) {
        return res.status(404).json({ error: "Configuración no encontrada." });
      }

      const backup = (config.rankingBackups || []).id(req.params.backupId);
      if (!backup) {
        return res.status(404).json({ error: "Respaldo no encontrado." });
      }

      const ops = (backup.entries || []).map((entry) => ({
        updateOne: {
          filter: { _id: entry.userId, role: "client" },
          update: {
            $set: {
              "points.weekly": entry.weekly || 0,
              "points.monthly": entry.monthly || 0,
              "points.annual": entry.annual || 0,
              "points.redeemable": entry.redeemable || 0,
              "points.total": entry.total || 0,
            },
          },
        },
      }));

      if (ops.length > 0) {
        await User.bulkWrite(ops);
      }

      config.annualRankingStarted = true;
      if (!config.annualRankingStartedAt) {
        config.annualRankingStartedAt = new Date();
      }
      await config.save();

      res.json({ ok: true, restoredCount: ops.length });
    } catch (error) {
      console.error("Error restaurando respaldo:", error);
      res
        .status(500)
        .json({ error: "No se pudo restaurar el respaldo del ranking." });
    }
  },
);

// =========================================================
// 1. GESTIÓN DE PERSONAL, TURNOS Y PERMISOS GRANULARES
// =========================================================
router.post(
  "/staff",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const {
        name,
        email,
        password,
        role,
        positionTitle,
        permissions,
        workSchedule,
      } = req.body;
      if (!name || !email || !role) {
        return res
          .status(400)
          .json({ error: "Nombre, correo y rol son obligatorios." });
      }

      const existe = await User.findOne({ email: email.toLowerCase() });
      if (existe) {
        return res
          .status(400)
          .json({ error: "Ese correo ya está registrado." });
      }

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password || "123456", salt);

      const nuevo = await User.create({
        name,
        email: email.toLowerCase(),
        password: passwordHash,
        role,
        positionTitle: positionTitle || "",
        permissions: {
          canCreateRoutines: Boolean(permissions?.canCreateRoutines),
          canGivePoints: Boolean(permissions?.canGivePoints),
          canManageStock: Boolean(permissions?.canManageStock),
          canRegisterClients: Boolean(permissions?.canRegisterClients),
        },
        workSchedule: {
          days: Array.isArray(workSchedule?.days)
            ? workSchedule.days
            : ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
          startTime: workSchedule?.startTime || "06:00",
          endTime: workSchedule?.endTime || "23:59",
          shiftLabel: workSchedule?.shiftLabel || "",
        },
      });

      res.status(201).json({ ok: true, user: nuevo });
    } catch (error) {
      res
        .status(500)
        .json({ error: "No se pudo crear el integrante del equipo." });
    }
  },
);

router.put(
  "/staff/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const { name, role, positionTitle, permissions, workSchedule } = req.body;
      const update = {};
      if (name !== undefined) update.name = name;
      if (role !== undefined) update.role = role;
      if (positionTitle !== undefined) update.positionTitle = positionTitle;
      if (permissions !== undefined) {
        if (permissions.canCreateRoutines !== undefined) {
          update["permissions.canCreateRoutines"] = Boolean(
            permissions.canCreateRoutines,
          );
        }
        if (permissions.canGivePoints !== undefined) {
          update["permissions.canGivePoints"] = Boolean(
            permissions.canGivePoints,
          );
        }
        if (permissions.canManageStock !== undefined) {
          update["permissions.canManageStock"] = Boolean(
            permissions.canManageStock,
          );
        }
        if (permissions.canRegisterClients !== undefined) {
          update["permissions.canRegisterClients"] = Boolean(
            permissions.canRegisterClients,
          );
        }
      }
      if (workSchedule !== undefined) {
        if (Array.isArray(workSchedule.days)) {
          update["workSchedule.days"] = workSchedule.days;
        }
        if (workSchedule.startTime !== undefined) {
          update["workSchedule.startTime"] = workSchedule.startTime;
        }
        if (workSchedule.endTime !== undefined) {
          update["workSchedule.endTime"] = workSchedule.endTime;
        }
        if (workSchedule.shiftLabel !== undefined) {
          update["workSchedule.shiftLabel"] = workSchedule.shiftLabel;
        }
      }

      const updated = await User.findByIdAndUpdate(
        req.params.id,
        { $set: update },
        { new: true },
      ).select("-password");
      res.json({ ok: true, user: updated });
    } catch (error) {
      res.status(500).json({ error: "No se pudo actualizar el personal." });
    }
  },
);

router.delete(
  "/staff/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      if (req.params.id === String(req.user._id)) {
        return res.status(400).json({
          error: "No podés eliminar la cuenta principal de Administración.",
        });
      }
      await User.findByIdAndDelete(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "No se pudo eliminar el usuario." });
    }
  },
);

// =========================================================
// 2. GESTIÓN DE SOCIOS: ALTA, PERFIL, FOTO, RESGUARDO EXCEL Y BAJA SEGURA
// =========================================================
router.post("/clients", protect, async (req, res) => {
  try {
    const puedeCrearSocio =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canRegisterClients === true;

    if (!puedeCrearSocio) {
      return res.status(403).json({
        error: "No tenés permiso habilitado para dar de alta socios.",
      });
    }

    const name = String(req.body.name || "").trim();
    const dniLimpio = normalizarDni(req.body.dni);
    const phone = String(req.body.phone || "").trim();
    const emailRaw = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const rawPassword = String(req.body.password || "").trim();

    if (!name || name.length < 3) {
      return res
        .status(400)
        .json({ error: "Ingresá el nombre y apellido completo del socio." });
    }
    if (!dniLimpio || dniLimpio.length < 6) {
      return res
        .status(400)
        .json({ error: "Ingresá un DNI válido para el ingreso del socio." });
    }

    const existeDni = await User.findOne({
      dni: dniLimpio,
      isDeleted: { $ne: true },
    });
    if (existeDni) {
      return res
        .status(400)
        .json({ error: "Ya existe un socio registrado con ese DNI." });
    }

    if (emailRaw) {
      const existeEmail = await User.findOne({
        email: emailRaw,
        isDeleted: { $ne: true },
      });
      if (existeEmail) {
        return res
          .status(400)
          .json({ error: "Ese correo electrónico ya está registrado." });
      }
    }

    const claveInicial = rawPassword.length >= 4 ? rawPassword : dniLimpio;
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(claveInicial, salt);

    const nuevoSocio = await User.create({
      name,
      dni: dniLimpio,
      phone,
      email: emailRaw || undefined,
      password: passwordHash,
      role: "client",
      approvalStatus: "approved",
      acceptedTermsAt: new Date(),
      points: {
        weekly: 0,
        monthly: 0,
        annual: 0,
        redeemable: 0,
        total: 0,
      },
    });

    const socioSafe = nuevoSocio.toObject();
    delete socioSafe.password;

    res.status(201).json({ ok: true, client: socioSafe });
  } catch (error) {
    console.error("Error creando socio:", error);
    res.status(500).json({ error: "No se pudo dar de alta al socio." });
  }
});

router.put("/clients/:id", protect, async (req, res) => {
  try {
    const esMismoSocio = String(req.user._id) === String(req.params.id);
    const esStaffAutorizado =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canRegisterClients === true;

    if (!esMismoSocio && !esStaffAutorizado) {
      return res
        .status(403)
        .json({ error: "Sin permiso para editar este perfil." });
    }

    const client = await User.findById(req.params.id);
    if (!client || client.role !== "client" || client.isDeleted) {
      return res.status(404).json({ error: "Socio no encontrado." });
    }

    const { name, phone, email, dni } = req.body;

    if (name !== undefined && String(name).trim().length >= 3) {
      client.name = String(name).trim();
    }
    if (phone !== undefined) {
      client.phone = String(phone).trim();
    }
    if (email !== undefined) {
      const emailLimpio = String(email).trim().toLowerCase();
      if (emailLimpio) {
        const duplicado = await User.findOne({
          email: emailLimpio,
          _id: { $ne: client._id },
          isDeleted: { $ne: true },
        });
        if (duplicado) {
          return res.status(400).json({
            error: "Ese correo electrónico ya pertenece a otro usuario.",
          });
        }
        client.email = emailLimpio;
      } else {
        client.email = undefined;
      }
    }
    if (dni !== undefined && esStaffAutorizado) {
      const dniLimpio = normalizarDni(dni);
      if (dniLimpio.length >= 6) {
        const dupDni = await User.findOne({
          dni: dniLimpio,
          _id: { $ne: client._id },
          isDeleted: { $ne: true },
        });
        if (dupDni) {
          return res
            .status(400)
            .json({ error: "Ese DNI ya pertenece a otro socio." });
        }
        client.dni = dniLimpio;
      }
    }

    await client.save();
    const poblado = await User.findById(client._id)
      .select("-password")
      .populate("assignedTrainer", "name positionTitle avatar");

    res.json({ ok: true, client: poblado });
  } catch (error) {
    console.error("Error actualizando perfil de socio:", error);
    res.status(500).json({ error: "No se pudo actualizar el perfil." });
  }
});

// Subir o cambiar foto de perfil de un socio
router.post(
  "/clients/:id/avatar",
  protect,
  upload.single("imagen"),
  async (req, res) => {
    try {
      const esMismoSocio = String(req.user._id) === String(req.params.id);
      const esStaffAutorizado = ["admin", "superadmin", "employee"].includes(
        req.user.role,
      );

      if (!esMismoSocio && !esStaffAutorizado) {
        return res
          .status(403)
          .json({ error: "Sin permiso para cambiar esta foto." });
      }

      if (!req.file) {
        return res.status(400).json({ error: "Seleccioná una imagen." });
      }

      const client = await User.findById(req.params.id);
      if (!client || client.isDeleted) {
        return res.status(404).json({ error: "Usuario no encontrado." });
      }

      if (client.avatar?.public_id) {
        await cloudinary.uploader
          .destroy(client.avatar.public_id)
          .catch(() => {});
      }

      const subida = await subirImagenCloudinary(req.file.buffer, "avatars");
      client.avatar = {
        url: subida.secure_url,
        public_id: subida.public_id,
      };
      await client.save();

      const poblado = await User.findById(client._id)
        .select("-password")
        .populate("assignedTrainer", "name positionTitle avatar");

      res.json({ ok: true, client: poblado });
    } catch (error) {
      console.error("Error subiendo avatar:", error);
      res
        .status(500)
        .json({ error: "No se pudo actualizar la foto de perfil." });
    }
  },
);

// Eliminar perfil de socio guardando respaldo histórico permanente para Excel
router.delete(
  "/clients/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const client = await User.findById(req.params.id);
      if (!client || client.role !== "client") {
        return res.status(404).json({ error: "Socio no encontrado." });
      }

      client.isDeleted = true;
      client.backupDni = client.dni || client.backupDni || "";
      client.backupEmail = client.email || client.backupEmail || "";
      client.dni = undefined;
      client.email = undefined;
      client.deletedAt = new Date();
      client.deletedBy = req.user.name || "Administración";
      await client.save();

      res.json({ ok: true });
    } catch (error) {
      console.error("Error eliminando socio con respaldo:", error);
      res
        .status(500)
        .json({ error: "No se pudo dar de baja el perfil del socio." });
    }
  },
);

// Exportar base completa de socios (activos + dados de baja) en formato Excel (.xlsx)
router.get(
  "/clients/export-excel",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const todosLosSocios = await User.find({ role: "client" })
        .populate("assignedTrainer", "name")
        .sort({ isDeleted: 1, name: 1 })
        .lean();

      const filas = todosLosSocios.map((s) => {
        const estadoLabel = s.isDeleted
          ? "Eliminado / Dado de baja"
          : s.approvalStatus === "pending"
            ? "Pendiente de aprobación"
            : "Activo";

        return {
          "Nombre y Apellido": s.name || "",
          DNI: s.dni || s.backupDni || "",
          "Teléfono / WhatsApp": s.phone || "",
          "Correo Electrónico": s.email || s.backupEmail || "",
          Estado: estadoLabel,
          "Profesor Asignado": s.assignedTrainer?.name || "Sin asignar",
          "Puntos Anuales": s.points?.annual || 0,
          "Puntos Canjeables": s.points?.redeemable || 0,
          "Fecha de Alta": s.createdAt
            ? new Date(s.createdAt).toLocaleDateString("es-AR")
            : "",
          "Fecha de Baja": s.deletedAt
            ? new Date(s.deletedAt).toLocaleDateString("es-AR")
            : "",
        };
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(
        filas.length > 0
          ? filas
          : [
              {
                "Nombre y Apellido": "Sin socios registrados aún",
                DNI: "",
                "Teléfono / WhatsApp": "",
                "Correo Electrónico": "",
                Estado: "",
                "Profesor Asignado": "",
                "Puntos Anuales": 0,
                "Puntos Canjeables": 0,
                "Fecha de Alta": "",
                "Fecha de Baja": "",
              },
            ],
      );

      ws["!cols"] = [
        { wch: 28 },
        { wch: 14 },
        { wch: 20 },
        { wch: 30 },
        { wch: 22 },
        { wch: 22 },
        { wch: 15 },
        { wch: 18 },
        { wch: 15 },
        { wch: 15 },
      ];

      XLSX.utils.book_append_sheet(wb, ws, "Respaldo Socios CG");
      const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

      const fechaStr = new Date().toISOString().slice(0, 10);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="Respaldo_Socios_CG_Center_Gym_${fechaStr}.xlsx"`,
      );
      res.send(buffer);
    } catch (error) {
      console.error("Error exportando Excel de socios:", error);
      res
        .status(500)
        .json({ error: "No se pudo generar el archivo Excel de respaldo." });
    }
  },
);

router.post("/clients/:id/approve", protect, async (req, res) => {
  try {
    const puedeAprobar = ["admin", "superadmin", "employee"].includes(
      req.user.role,
    );
    if (!puedeAprobar) {
      return res
        .status(403)
        .json({ error: "Sin permiso para aprobar solicitudes." });
    }

    const client = await User.findById(req.params.id);
    if (!client || client.role !== "client" || client.isDeleted) {
      return res
        .status(404)
        .json({ error: "Solicitud de socio no encontrada." });
    }

    client.approvalStatus = "approved";
    await client.save();

    res.json({ ok: true, client });
  } catch (error) {
    res.status(500).json({ error: "No se pudo aprobar la solicitud." });
  }
});

router.delete(
  "/clients/:id/reject",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const client = await User.findById(req.params.id);
      if (
        !client ||
        client.role !== "client" ||
        client.approvalStatus !== "pending"
      ) {
        return res
          .status(400)
          .json({ error: "Solo se pueden rechazar solicitudes pendientes." });
      }
      await User.findByIdAndDelete(req.params.id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "No se pudo rechazar la solicitud." });
    }
  },
);

router.post("/clients/:id/promo", protect, async (req, res) => {
  try {
    const puedeOperar =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canGivePoints === true;
    if (!puedeOperar) {
      return res
        .status(403)
        .json({ error: "No tenés permiso para otorgar puntos." });
    }

    const reglas = await obtenerReglasPuntos();
    if (!reglas.annualRankingStarted) {
      return res.status(400).json({
        error:
          "El Ranking Anual aún no inició. Administración debe dar el OK para comenzar a sumar puntos.",
      });
    }

    const { promoType } = req.body;
    const client = await User.findById(req.params.id);
    if (!client || client.isDeleted) {
      return res.status(404).json({ error: "Socio no encontrado." });
    }

    if (!client.promoTracking) {
      client.promoTracking = { googleReviewClaimed: false, igStoryDates: [] };
    }

    const hoyStr = new Date().toISOString().slice(0, 10);
    let pts = 0;
    let desc = "";

    if (promoType === "ig_story") {
      if ((client.promoTracking.igStoryDates || []).includes(hoyStr)) {
        return res
          .status(400)
          .json({ error: "Este socio ya sumó puntos por Historia IG hoy." });
      }
      client.promoTracking.igStoryDates.push(hoyStr);
      pts = reglas.igStory;
      desc = `Bono Historia Instagram (+${pts} pts)`;
    } else if (promoType === "google_review") {
      if (client.promoTracking.googleReviewClaimed) {
        return res
          .status(400)
          .json({ error: "Este socio ya reclamó el bono por Reseña Google." });
      }
      client.promoTracking.googleReviewClaimed = true;
      pts = reglas.googleReview;
      desc = `Bono Reseña Google (+${pts} pts)`;
    } else {
      return res.status(400).json({ error: "Tipo de bonificación inválida." });
    }

    sumarPuntosGlobales(client, pts);
    await client.save();

    await Transaction.create({
      type: "promo_bonus",
      client: client._id,
      staff: req.user._id,
      description: desc,
      amountARS: 0,
      pointsDelta: pts,
    });

    res.json({ ok: true, pointsAwarded: pts, client });
  } catch (error) {
    res.status(500).json({ error: "Error al acreditar bonificación." });
  }
});

router.post(
  "/clients/:id/reset-password-dni",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const client = await User.findById(req.params.id);
      if (!client || !client.dni || client.isDeleted) {
        return res
          .status(404)
          .json({ error: "Socio sin DNI registrado para blanquear." });
      }
      const salt = await bcrypt.genSalt(10);
      client.password = await bcrypt.hash(String(client.dni).trim(), salt);
      await client.save();
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "No se pudo blanquear la contraseña." });
    }
  },
);

// =========================================================
// 3. PRODUCTOS, CONTROL DE STOCK, REGLAS DE PUNTOS, VENTAS Y CANJES
// =========================================================
router.get("/products", protect, async (req, res) => {
  try {
    const products = await Product.find({ isActive: { $ne: false } }).sort({
      category: 1,
      name: 1,
    });
    res.json({ ok: true, products });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar productos." });
  }
});

router.post("/products", protect, async (req, res) => {
  try {
    const puedeStock =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canManageStock === true;

    if (!puedeStock) {
      return res.status(403).json({
        error: "No tenés permiso habilitado para cargar productos o stock.",
      });
    }

    const {
      name,
      category,
      stock,
      price,
      pointsAwarded,
      isRedeemable,
      redeemCostPoints,
    } = req.body;

    if (!name || price === undefined) {
      return res
        .status(400)
        .json({ error: "Nombre y precio son obligatorios." });
    }

    const product = await Product.create({
      name: name.trim(),
      category: category || "suplementos",
      stock: Math.max(0, Number(stock) || 0),
      price: Number(price),
      pointsAwarded: Number(pointsAwarded) || 0,
      isRedeemable: Boolean(isRedeemable),
      redeemCostPoints: Number(redeemCostPoints) || 0,
      isActive: true,
    });
    res.status(201).json({ ok: true, product });
  } catch (error) {
    res.status(500).json({ error: "No se pudo crear el producto." });
  }
});

router.put("/products/:id", protect, async (req, res) => {
  try {
    const puedeStock =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canManageStock === true;

    if (!puedeStock) {
      return res.status(403).json({
        error: "No tenés permiso habilitado para editar stock o productos.",
      });
    }

    const productoActual = await Product.findById(req.params.id);
    if (!productoActual) {
      return res.status(404).json({ error: "Producto no encontrado." });
    }

    const hayDesafioActivo = await Challenge.countDocuments({
      status: "active",
    });
    const cambiaPuntosGanados =
      req.body.pointsAwarded !== undefined &&
      Number(req.body.pointsAwarded) !== Number(productoActual.pointsAwarded);
    const cambiaCostoCanje =
      req.body.redeemCostPoints !== undefined &&
      Number(req.body.redeemCostPoints) !==
        Number(productoActual.redeemCostPoints);

    if (hayDesafioActivo > 0 && (cambiaPuntosGanados || cambiaCostoCanje)) {
      return res.status(400).json({
        error:
          "Hay un desafío activo: no se pueden modificar los puntos de los productos hasta que finalice.",
      });
    }

    const update = {};
    if (req.body.name !== undefined) update.name = req.body.name.trim();
    if (req.body.category !== undefined) update.category = req.body.category;
    if (req.body.stock !== undefined)
      update.stock = Math.max(0, Number(req.body.stock) || 0);
    if (req.body.price !== undefined) update.price = Number(req.body.price);
    if (req.body.pointsAwarded !== undefined) {
      update.pointsAwarded = Number(req.body.pointsAwarded);
    }
    if (req.body.isRedeemable !== undefined) {
      update.isRedeemable = Boolean(req.body.isRedeemable);
    }
    if (req.body.redeemCostPoints !== undefined) {
      update.redeemCostPoints = Number(req.body.redeemCostPoints);
    }

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true },
    );
    res.json({ ok: true, product: updated });
  } catch (error) {
    res.status(500).json({ error: "No se pudo actualizar el producto." });
  }
});

router.delete("/products/:id", protect, async (req, res) => {
  try {
    const puedeStock =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canManageStock === true;

    if (!puedeStock) {
      return res.status(403).json({
        error: "No tenés permiso habilitado para eliminar productos.",
      });
    }

    await Product.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "No se pudo eliminar el producto." });
  }
});

router.get("/points-config", protect, async (req, res) => {
  try {
    const [pointsConfig, activeCount] = await Promise.all([
      obtenerReglasPuntos(),
      Challenge.countDocuments({ status: "active" }),
    ]);
    res.json({
      ok: true,
      pointsConfig,
      hasActiveChallenge: activeCount > 0,
    });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Error al cargar la configuración de puntos." });
  }
});

// =========================================================
// CONFIGURACIÓN DE PUNTOS (ACEPTA 0 EN TODOS LOS CAMPOS)
// =========================================================
router.put(
  "/points-config",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const desafioActivo = await Challenge.findOne({
        status: "active",
        endDate: { $gt: new Date() },
      });

      if (desafioActivo) {
        return res.status(400).json({
          error:
            "Hay un desafío activo en curso. Los puntos solo se pueden modificar cuando finalice el desafío.",
        });
      }

      let cfg = await SiteConfig.findOne({ key: "main" });
      if (!cfg) cfg = await SiteConfig.create({ key: "main" });

      if (cfg.annualRankingStarted) {
        return res.status(400).json({
          error:
            "La Tabla Anual ya está en curso. Reseteala desde el control superior si necesitás cambiar la escala.",
        });
      }

      const {
        onTimeRenewal,
        googleReview,
        igStory,
        classBooking,
        communityPost,
      } = req.body;

      cfg.pointsConfig = {
        onTimeRenewal:
          onTimeRenewal !== undefined
            ? Math.max(0, Number(onTimeRenewal))
            : (cfg.pointsConfig?.onTimeRenewal ?? 100),
        googleReview:
          googleReview !== undefined
            ? Math.max(0, Number(googleReview))
            : (cfg.pointsConfig?.googleReview ?? 50),
        igStory:
          igStory !== undefined
            ? Math.max(0, Number(igStory))
            : (cfg.pointsConfig?.igStory ?? 10),
        classBooking:
          classBooking !== undefined
            ? Math.max(0, Number(classBooking))
            : (cfg.pointsConfig?.classBooking ?? 15),
        communityPost:
          communityPost !== undefined
            ? Math.max(0, Number(communityPost))
            : (cfg.pointsConfig?.communityPost ?? 20),
      };

      cfg.markModified("pointsConfig");
      await cfg.save();

      res.json({ ok: true, pointsConfig: cfg.pointsConfig });
    } catch (error) {
      res.status(500).json({ error: "No se pudo guardar la tabla de puntos." });
    }
  },
);

// =========================================================
// PRODUCTOS Y SERVICIOS (PÚBLICO PARA SOCIOS SIN STOCK INTERNO)
// =========================================================
router.get("/products", protect, async (req, res) => {
  try {
    const productos = await Product.find({ isActive: { $ne: false } }).sort({
      itemType: 1,
      category: 1,
      name: 1,
    });

    // Al cliente NO se le envía la cantidad numérica de stock, solo si está disponible
    if (req.user.role === "client") {
      const publicList = productos.map((p) => ({
        _id: p._id,
        name: p.name,
        itemType: p.itemType || "product",
        category: p.category,
        price: p.price,
        pointsAwarded: p.pointsAwarded,
        isRedeemable: p.isRedeemable,
        redeemCostPoints: p.redeemCostPoints,
        isAvailable: (p.stock ?? 0) > 0,
      }));
      return res.json({ ok: true, products: publicList });
    }

    res.json({ ok: true, products: productos });
  } catch (error) {
    res.status(500).json({ error: "No se pudo cargar el catálogo." });
  }
});

router.post("/products", protect, async (req, res) => {
  try {
    if (!puedeGestionarCatalogo(req.user)) {
      return res.status(403).json({
        error: "No tenés permisos para cargar productos o servicios.",
      });
    }

    const {
      name,
      itemType,
      category,
      stock,
      price,
      pointsAwarded,
      isRedeemable,
      redeemCostPoints,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "El nombre es obligatorio." });
    }

    const esServicio = itemType === "service" || category === "servicios";

    const product = await Product.create({
      name: name.trim(),
      itemType: esServicio ? "service" : "product",
      category: esServicio ? "servicios" : category || "suplementos",
      stock: stock !== undefined ? Math.max(0, Number(stock)) : 1,
      price: esServicio
        ? Math.max(0, Number(price) || 0)
        : Math.max(0, Number(price) || 0),
      pointsAwarded: esServicio ? 0 : Math.max(0, Number(pointsAwarded) || 0),
      isRedeemable: esServicio ? false : Boolean(isRedeemable),
      redeemCostPoints: esServicio
        ? 0
        : Math.max(0, Number(redeemCostPoints) || 0),
      isActive: true,
    });

    res.status(201).json({ ok: true, product });
  } catch (error) {
    res.status(500).json({ error: "Error al crear producto o servicio." });
  }
});

router.put("/products/:id", protect, async (req, res) => {
  try {
    if (!puedeGestionarCatalogo(req.user)) {
      return res.status(403).json({
        error: "No tenés permisos para editar productos o servicios.",
      });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: "Ítem no encontrado." });
    }

    const desafioActivo = await Challenge.findOne({
      status: "active",
      endDate: { $gt: new Date() },
    });

    if (req.body.name !== undefined && req.body.name.trim()) {
      product.name = req.body.name.trim();
    }
    if (req.body.itemType !== undefined) {
      product.itemType =
        req.body.itemType === "service" ? "service" : "product";
    }
    if (req.body.category !== undefined) {
      product.category = req.body.category;
    }
    if (req.body.stock !== undefined) {
      product.stock = Math.max(0, Number(req.body.stock));
    }
    if (req.body.price !== undefined) {
      product.price = Math.max(0, Number(req.body.price));
    }
    if (req.body.isRedeemable !== undefined) {
      product.isRedeemable = Boolean(req.body.isRedeemable);
    }

    if (!desafioActivo) {
      if (req.body.pointsAwarded !== undefined) {
        product.pointsAwarded = Math.max(0, Number(req.body.pointsAwarded));
      }
      if (req.body.redeemCostPoints !== undefined) {
        product.redeemCostPoints = Math.max(
          0,
          Number(req.body.redeemCostPoints),
        );
      }
    }

    await product.save();
    res.json({ ok: true, product, pointsLocked: Boolean(desafioActivo) });
  } catch (error) {
    res.status(500).json({ error: "No se pudo actualizar el ítem." });
  }
});

router.delete("/products/:id", protect, async (req, res) => {
  try {
    if (!puedeGestionarCatalogo(req.user)) {
      return res.status(403).json({
        error: "No tenés permisos para eliminar productos o servicios.",
      });
    }

    await Product.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Error al eliminar ítem." });
  }
});
router.post("/transactions", protect, async (req, res) => {
  try {
    const puedeOperar =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canGivePoints === true;
    if (!puedeOperar) {
      return res.status(403).json({
        error:
          "No tenés permiso habilitado para sumar puntos o registrar ventas.",
      });
    }

    const { clientId, productId, mode, quantity } = req.body;
    const qty = Math.max(1, parseInt(quantity, 10) || 1);

    const [client, product, reglas] = await Promise.all([
      User.findById(clientId),
      Product.findById(productId),
      obtenerReglasPuntos(),
    ]);

    if (!client || client.isDeleted || !product) {
      return res
        .status(404)
        .json({ error: "Cliente o producto no encontrado." });
    }

    if (mode === "redeem") {
      if (!product.isRedeemable || product.redeemCostPoints <= 0) {
        return res
          .status(400)
          .json({ error: "Este producto no está habilitado para canje." });
      }
      if ((product.stock || 0) < 1) {
        return res
          .status(400)
          .json({ error: "Sin stock disponible para canjear este premio." });
      }

      const saldoCanjeable =
        client.points?.redeemable ?? client.points?.annual ?? 0;
      if (saldoCanjeable < product.redeemCostPoints) {
        return res.status(400).json({
          error: "El socio no tiene puntos canjeables suficientes.",
        });
      }

      client.points.redeemable = saldoCanjeable - product.redeemCostPoints;
      product.stock = Math.max(0, (product.stock || 0) - 1);
      await Promise.all([client.save(), product.save()]);

      const tx = await Transaction.create({
        type: "point_redeem",
        client: client._id,
        staff: req.user._id,
        product: product._id,
        quantity: 1,
        description: `Canje: ${product.name}`,
        amountARS: 0,
        pointsDelta: -product.redeemCostPoints,
      });

      return res.status(201).json({ ok: true, transaction: tx });
    }

    if ((product.stock || 0) < qty) {
      return res.status(400).json({
        error: `Stock insuficiente para ${product.name} (disponible: ${product.stock || 0}).`,
      });
    }

    const puntosGanados = reglas.annualRankingStarted
      ? (product.pointsAwarded || 0) * qty
      : 0;

    product.stock = Math.max(0, (product.stock || 0) - qty);
    if (puntosGanados > 0) {
      sumarPuntosGlobales(client, puntosGanados);
    }
    await Promise.all([client.save(), product.save()]);

    const tx = await Transaction.create({
      type: "product_sale",
      client: client._id,
      staff: req.user._id,
      product: product._id,
      quantity: qty,
      description:
        qty > 1
          ? `Compra: ${qty}x ${product.name} (+${puntosGanados} pts)`
          : `Compra: ${product.name} (+${puntosGanados} pts)`,
      amountARS: (product.price || 0) * qty,
      pointsDelta: puntosGanados,
    });

    res.status(201).json({ ok: true, transaction: tx });
  } catch (error) {
    res.status(500).json({ error: "Error al registrar la operación." });
  }
});

// Panel de Control de Stock y Ventas del Día
const obtenerResumenStockYDia = async (req, res) => {
  try {
    const ahora = new Date();
    const inicioHoy = new Date(
      ahora.getFullYear(),
      ahora.getMonth(),
      ahora.getDate(),
    );

    const [productosActivos, ventasHoy] = await Promise.all([
      Product.find({ isActive: { $ne: false } })
        .sort({ stock: 1, name: 1 })
        .lean(),
      Transaction.find({
        createdAt: { $gte: inicioHoy },
      })
        .populate("client", "name dni phone")
        .populate("staff", "name")
        .populate("product", "name category stock")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const totalProductos = productosActivos.length;
    const totalUnidadesStock = productosActivos.reduce(
      (acc, p) => acc + (p.stock || 0),
      0,
    );
    const sinStock = productosActivos.filter((p) => (p.stock || 0) === 0);
    const bajoStock = productosActivos.filter(
      (p) => (p.stock || 0) > 0 && (p.stock || 0) <= 5,
    );

    const porCategoria = productosActivos.reduce((acc, p) => {
      const cat = p.category || "suplementos";
      if (!acc[cat]) {
        acc[cat] = { productos: 0, unidades: 0 };
      }
      acc[cat].productos += 1;
      acc[cat].unidades += p.stock || 0;
      return acc;
    }, {});

    let unidadesVendidasHoy = 0;
    let ventasCountHoy = 0;
    let puntosOtorgadosHoy = 0;
    let canjesCountHoy = 0;

    ventasHoy.forEach((t) => {
      if (t.type === "product_sale") {
        unidadesVendidasHoy += t.quantity || 1;
        ventasCountHoy += 1;
        puntosOtorgadosHoy += t.pointsDelta || 0;
      } else if (t.type === "promo_bonus") {
        puntosOtorgadosHoy += t.pointsDelta || 0;
      } else if (t.type === "point_redeem") {
        canjesCountHoy += 1;
      }
    });

    res.json({
      ok: true,
      stockSummary: {
        totalProductos,
        totalUnidadesStock,
        sinStockCount: sinStock.length,
        bajoStockCount: bajoStock.length,
        porCategoria,
        unidadesVendidasHoy,
        ventasCountHoy,
        puntosOtorgadosHoy,
        canjesCountHoy,
      },
      recentTransactions: ventasHoy,
    });
  } catch (error) {
    res.status(500).json({
      error: "Error al calcular el control de stock y ventas del día.",
    });
  }
};

router.get(
  "/stock-summary",
  protect,
  authorizeRoles("admin", "superadmin"),
  obtenerResumenStockYDia,
);

router.get(
  "/finance-summary",
  protect,
  authorizeRoles("admin", "superadmin"),
  obtenerResumenStockYDia,
);

// =========================================================
// 4. CHAT PRIVADO 1 A 1 DEL EQUIPO
// =========================================================
router.get(
  "/staff-chat",
  protect,
  authorizeRoles("admin", "superadmin", "employee", "trainer", "maintenance"),
  async (req, res) => {
    try {
      if (req.user.role === "superadmin") {
        const messages = await Message.find({ targetRole: "direct" })
          .populate("sender", "name role positionTitle avatar")
          .populate("recipients", "name role positionTitle avatar")
          .sort({ createdAt: 1 })
          .limit(300);
        return res.json({ ok: true, messages });
      }

      const messages = await Message.find({
        targetRole: "direct",
        clearedByAdmin: { $ne: true },
        popupDismissed: { $ne: true },
        hiddenFor: { $ne: req.user._id },
        $or: [{ sender: req.user._id }, { recipients: req.user._id }],
      })
        .populate("sender", "name role positionTitle avatar")
        .populate("recipients", "name role positionTitle avatar")
        .sort({ createdAt: 1 })
        .limit(200);

      res.json({ ok: true, messages });
    } catch (error) {
      res.status(500).json({ error: "Error al cargar el chat interno." });
    }
  },
);

router.post(
  "/staff-chat",
  protect,
  authorizeRoles("admin", "superadmin", "employee", "trainer", "maintenance"),
  upload.single("imagen"),
  async (req, res) => {
    try {
      const { body, recipientId, isPopup } = req.body;
      if ((!body || !body.trim()) && !req.file) {
        return res
          .status(400)
          .json({ error: "Escribí un mensaje o adjuntá una imagen." });
      }

      if (!recipientId) {
        return res
          .status(400)
          .json({ error: "Seleccioná a quién va dirigido el chat." });
      }

      const destinatario = await User.findById(recipientId);
      if (!destinatario) {
        return res.status(404).json({ error: "Destinatario no encontrado." });
      }

      let imageData = { url: "", public_id: "" };
      if (req.file) {
        const subida = await subirImagenCloudinary(
          req.file.buffer,
          "staff_chat",
        );
        imageData = { url: subida.secure_url, public_id: subida.public_id };
      }

      const esAdmin = ["admin", "superadmin"].includes(req.user.role);
      const popupFlag = esAdmin && String(isPopup) === "true";

      const msg = await Message.create({
        sender: req.user._id,
        targetRole: "direct",
        recipients: [destinatario._id],
        body: (body || "").trim(),
        image: imageData,
        allowReply: true,
        isPopup: popupFlag,
        expiresAt: null,
      });

      const poblado = await Message.findById(msg._id)
        .populate("sender", "name role positionTitle avatar")
        .populate("recipients", "name role positionTitle avatar");

      res.status(201).json({ ok: true, message: poblado });
    } catch (error) {
      console.error("Error enviando chat 1 a 1:", error);
      res.status(500).json({ error: "No se pudo enviar el mensaje." });
    }
  },
);

router.post(
  "/staff-chat/clear-mine/:peerId",
  protect,
  authorizeRoles("admin", "superadmin", "employee", "trainer", "maintenance"),
  async (req, res) => {
    try {
      const { peerId } = req.params;
      await Message.updateMany(
        {
          targetRole: "direct",
          $or: [
            { sender: req.user._id, recipients: peerId },
            { sender: peerId, recipients: req.user._id },
          ],
        },
        { $addToSet: { hiddenFor: req.user._id } },
      );
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "No se pudo limpiar tu chat." });
    }
  },
);

router.post(
  "/staff-chat/clear/:peerId",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const { peerId } = req.params;
      await Message.updateMany(
        {
          targetRole: "direct",
          $or: [
            { sender: req.user._id, recipients: peerId },
            { sender: peerId, recipients: req.user._id },
          ],
        },
        { $set: { clearedByAdmin: true } },
      );
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "No se pudo vaciar la conversación." });
    }
  },
);

router.post("/staff-chat/:id/dismiss-popup", protect, async (req, res) => {
  try {
    await Message.findByIdAndUpdate(req.params.id, {
      $set: { popupDismissed: true, clearedByAdmin: true },
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Error al cerrar el aviso pop-up." });
  }
});

// =========================================================
// 5. DESAFÍOS (PUNTOS CONTADOS DESDE EL INICIO DEL DESAFÍO HASTA SU CIERRE)
// =========================================================
router.get("/challenges", protect, async (req, res) => {
  try {
    const rawActive = await Challenge.find({ status: "active" })
      .sort({ createdAt: -1 })
      .lean();

    const activeChallenges = await Promise.all(
      rawActive.map(async (ch) => ({
        ...ch,
        leaderboard: await calcularRankingDesafio(ch),
      })),
    );

    const hasActiveChallenge = activeChallenges.length > 0;

    if (req.user.role === "client") {
      const myWins = await Challenge.find({
        status: "completed",
        "winner.user": req.user._id,
      })
        .sort({ "winner.closedAt": -1 })
        .limit(5);

      return res.json({
        ok: true,
        hasActiveChallenge,
        activeChallenges,
        myWins,
        history: [],
      });
    }

    const history = await Challenge.find({ status: "completed" })
      .sort({ "winner.closedAt": -1 })
      .limit(30);

    res.json({
      ok: true,
      hasActiveChallenge,
      activeChallenges,
      myWins: [],
      history,
    });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar los desafíos." });
  }
});

router.post(
  "/challenges",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const { title, description, period, prize, endDate, durationDays } =
        req.body;
      if (!title || !period || !prize || (!endDate && !durationDays)) {
        return res.status(400).json({
          error: "Completá título, período, premio y duración/fecha de cierre.",
        });
      }

      const existeMismoPeriodo = await Challenge.findOne({
        period,
        status: "active",
      });
      if (existeMismoPeriodo) {
        return res.status(400).json({
          error:
            "Ya hay un desafío activo para ese período. Finalizalo antes de abrir otro.",
        });
      }

      let fechaCierre;
      if (durationDays) {
        fechaCierre = new Date(
          Date.now() + Number(durationDays) * 24 * 60 * 60 * 1000,
        );
      } else {
        fechaCierre = new Date(`${endDate}T23:59:59`);
        if (Number.isNaN(fechaCierre.getTime())) {
          fechaCierre = new Date(endDate);
        }
      }

      const challenge = await Challenge.create({
        title: title.trim(),
        description: (description || "").trim(),
        period,
        prize: prize.trim(),
        endDate: fechaCierre,
        status: "active",
      });

      res.status(201).json({ ok: true, challenge });
    } catch (error) {
      res.status(500).json({ error: "No se pudo crear el desafío." });
    }
  },
);

router.post(
  "/challenges/:id/finalize",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const challenge = await Challenge.findById(req.params.id);
      if (!challenge || challenge.status !== "active") {
        return res
          .status(400)
          .json({ error: "Desafío no encontrado o ya finalizado." });
      }

      const tablaDesafio = await calcularRankingDesafio(challenge);
      const lider = tablaDesafio[0] || null;
      const puntosGanador = lider ? lider.points : 0;

      challenge.status = "completed";
      challenge.winner = {
        user: lider?._id || null,
        name: lider?.name || "Sin participantes",
        points: puntosGanador,
        closedAt: new Date(),
      };
      await challenge.save();

      if (lider && puntosGanador > 0) {
        await Message.create({
          sender: req.user._id,
          targetRole: "client",
          recipients: [lider._id],
          subject: `🏆 ¡Ganaste el desafío: ${challenge.title}!`,
          body: `¡Felicitaciones ${lider.name}! Saliste #1 con ${puntosGanador} puntos sumados durante el desafío y ganaste: ${challenge.prize}. Pasá por recepción a retirarlo.`,
          allowReply: false,
        });
      }

      res.json({ ok: true, challenge });
    } catch (error) {
      console.error("Error finalizando desafío:", error);
      res.status(500).json({ error: "No se pudo cerrar el desafío." });
    }
  },
);

// =========================================================
// 6. BUZÓN DE QUEJAS Y SUGERENCIAS DE SOCIOS
// =========================================================
router.post("/feedback", protect, async (req, res) => {
  try {
    const { category, message, isAnonymous } = req.body;
    if (!message || !message.trim()) {
      return res
        .status(400)
        .json({ error: "Escribí tu mensaje antes de enviarlo." });
    }
    const fb = await Feedback.create({
      sender: req.user._id,
      category: category || "sugerencia",
      message: message.trim(),
      isAnonymous: Boolean(isAnonymous),
    });
    res.status(201).json({ ok: true, feedback: fb });
  } catch (error) {
    res.status(500).json({ error: "No se pudo enviar al buzón." });
  }
});

router.get(
  "/feedback",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const items = await Feedback.find()
        .populate("sender", "name email dni")
        .sort({ createdAt: -1 })
        .limit(60);

      const formateados = items.map((item) => ({
        _id: item._id,
        category: item.category,
        message: item.message,
        isAnonymous: item.isAnonymous,
        isRead: item.isRead,
        createdAt: item.createdAt,
        senderName: item.isAnonymous
          ? "Socio Anónimo"
          : item.sender?.name || "Socio",
      }));

      res.json({ ok: true, feedback: formateados });
    } catch (error) {
      res.status(500).json({ error: "Error al leer el buzón." });
    }
  },
);

router.put(
  "/feedback/:id/read",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      await Feedback.findByIdAndUpdate(req.params.id, { isRead: true });
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "Error al marcar como leído." });
    }
  },
);

// =========================================================
// 7. RUTAS OCULTAS DEL SUPER ADMIN (AUDITORÍA, BRANDING Y RESPALDO)
// =========================================================
router.get(
  "/super/audit",
  protect,
  authorizeRoles("superadmin"),
  async (req, res) => {
    try {
      const [allChats, allPosts, config] = await Promise.all([
        Message.find({ targetRole: "direct" })
          .populate("sender", "name role email")
          .populate("recipients", "name role email")
          .sort({ createdAt: -1 })
          .limit(300),
        Post.find()
          .populate("author", "name role email")
          .sort({ createdAt: -1 })
          .limit(150),
        SiteConfig.findOne({ key: "main" }).lean(),
      ]);
      res.json({
        ok: true,
        allChats,
        allPosts,
        rankingBackups: (config?.rankingBackups || []).slice().reverse(),
      });
    } catch (error) {
      res.status(500).json({ error: "Error al cargar auditoría." });
    }
  },
);

router.post(
  "/super/upload-site-asset",
  protect,
  authorizeRoles("superadmin"),
  upload.single("imagen"),
  async (req, res) => {
    try {
      const { slot } = req.body;
      if (!req.file || !slot) {
        return res
          .status(400)
          .json({ error: "Seleccioná una imagen y el destino." });
      }

      const subida = await subirImagenCloudinary(req.file.buffer, "branding");
      const updateField =
        slot === "logoUrl"
          ? { logoUrl: subida.secure_url }
          : { [`heroPhotos.${slot}`]: subida.secure_url };

      const config = await SiteConfig.findOneAndUpdate(
        { key: "main" },
        { $set: updateField },
        { new: true, upsert: true },
      );

      res.json({ ok: true, config });
    } catch (error) {
      res
        .status(500)
        .json({ error: "No se pudo actualizar la imagen del sitio." });
    }
  },
);

router.post(
  "/super/gallery",
  protect,
  authorizeRoles("superadmin"),
  upload.single("imagen"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res
          .status(400)
          .json({ error: "Seleccioná una imagen para agregar." });
      }

      const subida = await subirImagenCloudinary(req.file.buffer, "branding");
      const caption = (req.body.caption || "").trim();

      const config = await SiteConfig.findOneAndUpdate(
        { key: "main" },
        {
          $set: { galleryInitialized: true },
          $push: { heroGallery: { url: subida.secure_url, caption } },
        },
        { new: true, upsert: true },
      );

      res.json({ ok: true, config });
    } catch (error) {
      res
        .status(500)
        .json({ error: "No se pudo agregar la foto al carrusel." });
    }
  },
);

router.delete(
  "/super/gallery/:photoId",
  protect,
  authorizeRoles("superadmin"),
  async (req, res) => {
    try {
      const config = await SiteConfig.findOneAndUpdate(
        { key: "main" },
        {
          $set: { galleryInitialized: true },
          $pull: { heroGallery: { _id: req.params.photoId } },
        },
        { new: true },
      );

      res.json({ ok: true, config });
    } catch (error) {
      res.status(500).json({ error: "No se pudo eliminar la foto." });
    }
  },
);

router.post(
  "/super/recover-admin",
  protect,
  authorizeRoles("superadmin"),
  async (req, res) => {
    try {
      const { email, newPassword, name } = req.body;
      const update = {};
      if (email) update.email = email.toLowerCase().trim();
      if (name) update.name = name.trim();
      if (newPassword && newPassword.length >= 6) {
        const salt = await bcrypt.genSalt(10);
        update.password = await bcrypt.hash(newPassword, salt);
      }

      const adminUser = await User.findOneAndUpdate(
        { role: "admin" },
        { $set: update },
        { new: true },
      ).select("-password");

      res.json({ ok: true, admin: adminUser });
    } catch (error) {
      res
        .status(500)
        .json({ error: "No se pudo actualizar la cuenta de Administración." });
    }
  },
);

// =========================================================
// 8. PUBLICIDAD EXTERNA EN COMUNIDAD (HASTA 4 ESPACIOS)
// =========================================================
router.post(
  "/community-ads/:slot",
  protect,
  authorizeRoles("admin", "superadmin"),
  upload.single("imagen"),
  async (req, res) => {
    try {
      const slot = Number(req.params.slot);
      if (![1, 2, 3, 4].includes(slot)) {
        return res.status(400).json({ error: "Espacio inválido (1 a 4)." });
      }
      if (!req.file) {
        return res.status(400).json({ error: "Seleccioná una imagen." });
      }

      let config = await SiteConfig.findOne({ key: "main" });
      if (!config) config = await SiteConfig.create({ key: "main" });

      const anterior = (config.communityAds || []).find(
        (ad) => ad.slot === slot,
      );
      if (anterior?.publicId) {
        await cloudinary.uploader.destroy(anterior.publicId).catch(() => {});
      }

      const uploaded = await subirImagenCloudinary(
        req.file.buffer,
        "publicidad",
      );

      const filtrados = (config.communityAds || []).filter(
        (ad) => ad.slot !== slot,
      );
      filtrados.push({
        slot,
        imageUrl: uploaded.secure_url,
        publicId: uploaded.public_id,
        linkUrl: (req.body.linkUrl || "").trim(),
      });

      config.communityAds = filtrados.sort((a, b) => a.slot - b.slot);
      await config.save();

      res.json({ ok: true, communityAds: config.communityAds });
    } catch (err) {
      console.error("Error subiendo anuncio:", err);
      res.status(500).json({ error: "No se pudo guardar el anuncio." });
    }
  },
);

router.delete(
  "/community-ads/:slot",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const slot = Number(req.params.slot);
      const config = await SiteConfig.findOne({ key: "main" });
      if (!config) return res.json({ ok: true, communityAds: [] });

      const anterior = (config.communityAds || []).find(
        (ad) => ad.slot === slot,
      );
      if (anterior?.publicId) {
        await cloudinary.uploader.destroy(anterior.publicId).catch(() => {});
      }

      config.communityAds = (config.communityAds || []).filter(
        (ad) => ad.slot !== slot,
      );
      await config.save();

      res.json({ ok: true, communityAds: config.communityAds });
    } catch {
      res.status(500).json({ error: "No se pudo eliminar el anuncio." });
    }
  },
);

// Actualizar solo el enlace (linkUrl) de un espacio publicitario
router.patch(
  "/community-ads/:slot",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const slot = Number(req.params.slot);
      const config = await SiteConfig.findOne({ key: "main" });
      if (!config) {
        return res.status(404).json({ error: "Configuración no encontrada." });
      }

      const idx = (config.communityAds || []).findIndex(
        (ad) => ad.slot === slot,
      );
      if (idx === -1) {
        return res
          .status(400)
          .json({ error: "Primero subí la imagen de ese espacio." });
      }

      config.communityAds[idx].linkUrl = (req.body.linkUrl || "").trim();
      await config.save();

      res.json({ ok: true, communityAds: config.communityAds });
    } catch {
      res.status(500).json({ error: "No se pudo guardar el enlace." });
    }
  },
);

module.exports = router;
