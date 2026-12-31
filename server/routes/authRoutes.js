const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

// =========================================================
// ESCUDO ANTI-SPAM Y FUERZA BRUTA POR IP
// =========================================================
const intentosPorIP = new Map();

const crearRateLimiter = ({ maxIntentos, ventanaMs, mensajeError }) => {
  return (req, res, next) => {
    const ip =
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.ip ||
      "unknown";
    const clave = `${req.path}:${ip}`;
    const ahora = Date.now();
    const registro = intentosPorIP.get(clave);

    if (!registro || ahora > registro.expiraEn) {
      intentosPorIP.set(clave, { cuenta: 1, expiraEn: ahora + ventanaMs });
      return next();
    }

    if (registro.cuenta >= maxIntentos) {
      return res.status(429).json({ error: mensajeError });
    }

    registro.cuenta += 1;
    next();
  };
};

setInterval(
  () => {
    const ahora = Date.now();
    for (const [clave, val] of intentosPorIP.entries()) {
      if (ahora > val.expiraEn) intentosPorIP.delete(clave);
    }
  },
  30 * 60 * 1000,
);

const limiterLogin = crearRateLimiter({
  maxIntentos: 12,
  ventanaMs: 15 * 60 * 1000,
  mensajeError:
    "Demasiados intentos de ingreso. Esperá 15 minutos y volvé a probar.",
});

const limiterRegistro = crearRateLimiter({
  maxIntentos: 5,
  ventanaMs: 60 * 60 * 1000,
  mensajeError:
    "Se alcanzó el límite de solicitudes desde esta conexión. Intentá más tarde.",
});

const normalizarDni = (valor) => String(valor || "").replace(/\D/g, "");

const generarToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "180d" });

// =========================================================
// POST /api/auth/login -> Ingreso híbrido con DNI o Correo
// =========================================================
router.post("/login", limiterLogin, async (req, res) => {
  try {
    const rawIdentifier = String(
      req.body.identifier || req.body.email || "",
    ).trim();
    const password = String(req.body.password || "");

    if (!rawIdentifier || !password) {
      return res
        .status(400)
        .json({ error: "Ingresá tu DNI o correo y tu contraseña." });
    }

    let user = null;
    if (rawIdentifier.includes("@")) {
      user = await User.findOne({
        email: rawIdentifier.toLowerCase(),
        isDeleted: { $ne: true },
      }).populate("assignedTrainer", "name positionTitle avatar");
    } else {
      const dniLimpio = normalizarDni(rawIdentifier);
      if (dniLimpio.length >= 6) {
        user = await User.findOne({
          dni: dniLimpio,
          isDeleted: { $ne: true },
        }).populate("assignedTrainer", "name positionTitle avatar");
      }
      if (!user) {
        user = await User.findOne({
          email: rawIdentifier.toLowerCase(),
          isDeleted: { $ne: true },
        }).populate("assignedTrainer", "name positionTitle avatar");
      }
    }

    if (!user || user.isDeleted) {
      return res
        .status(401)
        .json({ error: "DNI/correo o contraseña incorrectos." });
    }

    const passwordOk = await bcrypt.compare(password, user.password);
    if (!passwordOk) {
      return res
        .status(401)
        .json({ error: "DNI/correo o contraseña incorrectos." });
    }

    if (user.approvalStatus === "pending") {
      return res.status(403).json({
        error:
          "Tu solicitud de socio está pendiente de aprobación. Avisá en recepción para habilitar tu ingreso.",
      });
    }

    if (user.approvalStatus === "rejected") {
      return res.status(403).json({
        error:
          "Tu solicitud fue rechazada. Consultá en recepción de CG Center Gym.",
      });
    }

    const userSafe = user.toObject();
    delete userSafe.password;

    res.json({
      ok: true,
      token: generarToken(user._id),
      user: userSafe,
    });
  } catch (error) {
    console.error("Error en login:", error);
    res.status(500).json({ error: "Error interno al iniciar sesión." });
  }
});

// =========================================================
// POST /api/auth/register -> Alta de Socio en estado PENDIENTE
// =========================================================
router.post("/register", limiterRegistro, async (req, res) => {
  try {
    if (req.body.website && String(req.body.website).trim().length > 0) {
      return res.status(201).json({
        ok: true,
        pending: true,
        message: "Solicitud recibida.",
      });
    }

    const name = String(req.body.name || "")
      .trim()
      .slice(0, 80);
    const dniLimpio = normalizarDni(req.body.dni);
    const phone = String(req.body.phone || "")
      .trim()
      .slice(0, 30);
    const emailRaw = String(req.body.email || "")
      .trim()
      .toLowerCase()
      .slice(0, 100);
    const password = String(req.body.password || "");
    const acceptedTerms = req.body.acceptedTerms !== false;

    if (!name || name.length < 3) {
      return res
        .status(400)
        .json({ error: "Ingresá tu nombre y apellido completo." });
    }
    if (!dniLimpio || dniLimpio.length < 7 || dniLimpio.length > 9) {
      return res
        .status(400)
        .json({ error: "Ingresá un número de DNI válido (7 u 8 dígitos)." });
    }
    if (!password || password.length < 4) {
      return res
        .status(400)
        .json({ error: "Elegí una contraseña de al menos 4 caracteres." });
    }
    if (!acceptedTerms) {
      return res.status(400).json({
        error: "Debés aceptar las Bases y Condiciones para registrarte.",
      });
    }

    const existeDni = await User.findOne({
      dni: dniLimpio,
      isDeleted: { $ne: true },
    });
    if (existeDni) {
      return res.status(400).json({
        error:
          existeDni.approvalStatus === "pending"
            ? "Ya existe una solicitud pendiente con ese DNI. Avisá en recepción para que la aprueben."
            : "Ese DNI ya está registrado. Probá iniciar sesión con tu documento.",
      });
    }

    if (emailRaw) {
      const existeEmail = await User.findOne({
        email: emailRaw,
        isDeleted: { $ne: true },
      });
      if (existeEmail) {
        return res
          .status(400)
          .json({ error: "Ese correo electrónico ya está en uso." });
      }
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    await User.create({
      name,
      dni: dniLimpio,
      phone,
      email: emailRaw || undefined,
      password: passwordHash,
      role: "client",
      approvalStatus: "pending",
      acceptedTermsAt: new Date(),
    });

    res.status(201).json({
      ok: true,
      pending: true,
      message:
        "¡Solicitud enviada! Acercate por recepción o avisá por WhatsApp para que habiliten tu cuenta con tu DNI.",
    });
  } catch (error) {
    console.error("Error en registro:", error);
    res
      .status(500)
      .json({ error: "No se pudo procesar la solicitud de socio." });
  }
});

// =========================================================
// PUT /api/auth/change-password -> Cambio de clave sin tocar puntos ni datos
// =========================================================
router.put("/change-password", protect, async (req, res) => {
  try {
    const currentPassword = String(req.body.currentPassword || "");
    const newPassword = String(req.body.newPassword || "");

    if (!currentPassword || newPassword.length < 4) {
      return res.status(400).json({
        error: "Ingresá tu clave actual y una nueva de al menos 4 caracteres.",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.isDeleted) {
      return res.status(404).json({ error: "Usuario no encontrado." });
    }

    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) {
      return res
        .status(401)
        .json({ error: "La contraseña actual es incorrecta." });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({
      ok: true,
      message: "Contraseña actualizada sin modificar tus datos.",
    });
  } catch (error) {
    console.error("Error al cambiar contraseña:", error);
    res.status(500).json({ error: "No se pudo actualizar la contraseña." });
  }
});

// =========================================================
// GET /api/auth/me & GET /api/auth/users
// =========================================================
router.get("/me", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("-password")
      .populate("assignedTrainer", "name positionTitle avatar");
    if (!user || user.isDeleted) {
      return res.status(404).json({ error: "Usuario no encontrado." });
    }
    res.json({ ok: true, user });
  } catch (error) {
    res.json({ ok: true, user: req.user });
  }
});

router.get("/users", protect, async (req, res) => {
  try {
    const role = req.user.role;
    const esAdminOSuper = ["admin", "superadmin"].includes(role);
    const esStaffOperativo = ["employee", "trainer"].includes(role);

    const filtro =
      role === "superadmin"
        ? { isDeleted: { $ne: true } }
        : esAdminOSuper || esStaffOperativo
          ? { role: { $ne: "superadmin" }, isDeleted: { $ne: true } }
          : {
              role: { $ne: "superadmin" },
              isDeleted: { $ne: true },
              approvalStatus: { $nin: ["pending", "rejected"] },
            };

    // Clientes y mantenimiento no reciben DNI, correo, teléfono ni respaldos de terceros
    const projection = esAdminOSuper
      ? "-password"
      : esStaffOperativo
        ? "-password -backupDni -backupEmail"
        : "name role positionTitle avatar points approvalStatus workSchedule assignedTrainer";

    const users = await User.find(filtro)
      .select(projection)
      .populate("assignedTrainer", "name positionTitle avatar")
      .sort({ name: 1 });

    res.json({ ok: true, users });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar usuarios." });
  }
});

module.exports = router;
