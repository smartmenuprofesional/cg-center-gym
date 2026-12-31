const express = require("express");
const multer = require("multer");
const Post = require("../models/Post");
const Message = require("../models/Message");
const User = require("../models/User");
const SiteConfig = require("../models/SiteConfig");
const Transaction = require("../models/Transaction");
const Challenge = require("../models/Challenge");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");
const { cloudinary, subirImagenCloudinary } = require("../config/cloudinary");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const esMimeImagen = (file.mimetype || "").startsWith("image/");
    const esExtImagen = /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(
      file.originalname || "",
    );
    if (esMimeImagen || esExtImagen) {
      return cb(null, true);
    }
    return cb(new Error("Solo se permiten archivos de imagen."));
  },
});

const HORAS_24_MS = 24 * 60 * 60 * 1000;

const obtenerEstadoDesafios = async () => {
  const ahora = new Date();
  const [config, activeWeekly, activeMonthly] = await Promise.all([
    SiteConfig.findOne({ key: "main" }).lean(),
    Challenge.countDocuments({
      period: "weekly",
      status: "active",
      endDate: { $gt: ahora },
    }),
    Challenge.countDocuments({
      period: "monthly",
      status: "active",
      endDate: { $gt: ahora },
    }),
  ]);
  const annual = Boolean(config?.annualRankingStarted);
  const weekly = activeWeekly > 0;
  const monthly = activeMonthly > 0;
  return {
    config,
    weekly,
    monthly,
    annual,
    pointsEnabled: weekly || monthly || annual,
  };
};

// =========================================================
// RANKING ANUAL DE SOCIOS
// =========================================================
router.get("/ranking", protect, async (req, res) => {
  try {
    const [estado, ranking] = await Promise.all([
      obtenerEstadoDesafios(),
      User.find({
        role: "client",
        approvalStatus: { $ne: "pending" },
        isDeleted: { $ne: true },
      })
        .select("name avatar points")
        .sort({ "points.annual": -1, "points.total": -1, name: 1 })
        .limit(50)
        .lean(),
    ]);

    res.json({
      ok: true,
      annualRankingStarted: estado.annual,
      annualRankingStartedAt: estado.config?.annualRankingStartedAt || null,
      hasActiveChallenge: estado.weekly || estado.monthly,
      pointsEnabled: estado.pointsEnabled,
      communityPostPoints: estado.config?.pointsConfig?.communityPost ?? 20,
      ranking,
    });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar el ranking anual." });
  }
});

// =========================================================
// MURO DE COMUNIDAD (24 HORAS)
// =========================================================
router.get("/posts", protect, async (req, res) => {
  try {
    const ahora = new Date();
    const posts = await Post.find({
      $or: [{ expiresAt: { $gt: ahora } }, { expiresAt: null }],
    })
      .populate("author", "name role positionTitle avatar")
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    res.json({ ok: true, posts });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar el muro de comunidad." });
  }
});

router.post("/posts", protect, upload.single("imagen"), async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res
        .status(400)
        .json({ error: "Escribí un mensaje para publicar en el muro." });
    }

    let imageData = { url: "", public_id: "" };
    if (req.file) {
      const subida = await subirImagenCloudinary(
        req.file.buffer,
        "community_posts",
      );
      imageData = { url: subida.secure_url, public_id: subida.public_id };
    }

    const post = await Post.create({
      author: req.user._id,
      content: content.trim(),
      image: imageData,
      claps: [],
      expiresAt: new Date(Date.now() + HORAS_24_MS),
    });

    if (req.user.role === "client") {
      const estado = await obtenerEstadoDesafios();
      const ptsPost = Number(estado.config?.pointsConfig?.communityPost ?? 20);

      if (estado.pointsEnabled && ptsPost > 0) {
        const incPoints = {
          "points.redeemable": ptsPost,
          "points.total": ptsPost,
        };
        if (estado.weekly) incPoints["points.weekly"] = ptsPost;
        if (estado.monthly) incPoints["points.monthly"] = ptsPost;
        if (estado.annual) incPoints["points.annual"] = ptsPost;

        await User.findByIdAndUpdate(req.user._id, {
          $inc: incPoints,
        });

        await Transaction.create({
          type: "promo_bonus",
          client: req.user._id,
          staff: req.user._id,
          description: `Publicación en Comunidad (+${ptsPost} pts)`,
          amountARS: 0,
          pointsDelta: ptsPost,
        });
      }
    }

    const poblado = await Post.findById(post._id).populate(
      "author",
      "name role positionTitle avatar",
    );

    res.status(201).json({ ok: true, post: poblado });
  } catch (error) {
    console.error("Error creando post:", error);
    res.status(500).json({ error: "No se pudo crear la publicación." });
  }
});

router.put("/posts/:id/clap", protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).select("claps");
    if (!post) {
      return res.status(404).json({ error: "Publicación no encontrada." });
    }

    const userIdStr = String(req.user._id);
    const yaApoyo = Array.isArray(post.claps)
      ? post.claps.some((id) => id && String(id) === userIdStr)
      : false;

    const updated = await Post.findByIdAndUpdate(
      post._id,
      yaApoyo
        ? { $pull: { claps: req.user._id } }
        : { $addToSet: { claps: req.user._id } },
      { new: true },
    ).select("claps");

    res.json({
      ok: true,
      clapsCount: Array.isArray(updated?.claps) ? updated.claps.length : 0,
    });
  } catch (error) {
    console.error("Error en clap:", error);
    res.status(500).json({ error: "No se pudo registrar el apoyo." });
  }
});

router.delete("/posts/:id", protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).populate("author", "role");
    if (!post) {
      return res.status(404).json({ error: "Publicación no encontrada." });
    }

    const esAdmin = ["admin", "superadmin"].includes(req.user.role);
    const esRecepcion = req.user.role === "employee";
    const autorId = String(post.author?._id || post.author);
    const autorRol = post.author?.role;
    const esAutor = autorId === String(req.user._id);
    const esPostDeAdmin = ["admin", "superadmin"].includes(autorRol);

    if (!esAdmin && !esAutor && !(esRecepcion && !esPostDeAdmin)) {
      return res.status(403).json({
        error:
          "Sin permiso para eliminar esta publicación (no podés borrar publicaciones de Administración).",
      });
    }

    if (post.image?.public_id) {
      await cloudinary.uploader.destroy(post.image.public_id).catch(() => {});
    }

    await Post.findByIdAndDelete(post._id);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "No se pudo eliminar la publicación." });
  }
});

// =========================================================
// CONSULTAS SOCIOS -> RECEPCIÓN / PROFESORES (24 HORAS)
// =========================================================
router.get("/messages", protect, async (req, res) => {
  try {
    const ahora = new Date();
    const vigencia = {
      $or: [{ expiresAt: { $gt: ahora } }, { expiresAt: null }],
    };

    const condiciones = [vigencia];

    if (req.user.role === "client") {
      condiciones.push({
        $or: [{ sender: req.user._id }, { recipients: req.user._id }],
      });
    } else if (req.user.role === "trainer") {
      condiciones.push({
        $or: [
          { recipients: req.user._id },
          { targetRole: "trainer" },
          { targetRole: "all" },
        ],
      });
    } else if (req.user.role === "employee") {
      condiciones.push({
        $or: [
          { recipients: req.user._id },
          { targetRole: "employee" },
          { targetRole: "all" },
        ],
      });
    } else if (req.user.role === "maintenance") {
      condiciones.push({
        $or: [
          { recipients: req.user._id },
          { targetRole: "maintenance" },
          { targetRole: "all" },
        ],
      });
    }
    // admin y superadmin ven todas las consultas no directas

    const messages = await Message.find({
      targetRole: { $ne: "direct" },
      $and: condiciones,
    })
      .populate("sender", "name role dni")
      .populate("recipients", "name role")
      .populate("replies.sender", "name role")
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ ok: true, messages });
  } catch (error) {
    res.status(500).json({ error: "Error al cargar consultas." });
  }
});

router.post("/messages", protect, async (req, res) => {
  try {
    const { body, targetRole, recipientId } = req.body;
    if (!body || !body.trim()) {
      return res.status(400).json({ error: "Escribí tu consulta." });
    }

    const rolesPermitidos =
      req.user.role === "client"
        ? ["employee", "trainer"]
        : ["employee", "trainer", "maintenance", "client", "all"];

    const destinoFinal = rolesPermitidos.includes(targetRole)
      ? targetRole
      : "employee";

    const msg = await Message.create({
      sender: req.user._id,
      targetRole: destinoFinal,
      recipients: recipientId ? [recipientId] : [],
      body: body.trim(),
      expiresAt: new Date(Date.now() + HORAS_24_MS),
    });

    const poblado = await Message.findById(msg._id)
      .populate("sender", "name role dni")
      .populate("recipients", "name role")
      .populate("replies.sender", "name role");

    res.status(201).json({ ok: true, message: poblado });
  } catch (error) {
    res.status(500).json({ error: "No se pudo enviar la consulta." });
  }
});

router.post("/messages/:id/reply", protect, async (req, res) => {
  try {
    const { body } = req.body;
    if (!body || !body.trim()) {
      return res.status(400).json({ error: "Escribí una respuesta." });
    }

    const original = await Message.findById(req.params.id).select(
      "sender recipients targetRole",
    );
    if (!original) {
      return res.status(404).json({ error: "Consulta no encontrada." });
    }

    if (original.targetRole === "direct") {
      return res
        .status(400)
        .json({ error: "Usá el chat interno para mensajes directos." });
    }

    const userIdStr = String(req.user._id);
    const esAdmin = ["admin", "superadmin"].includes(req.user.role);
    const esRecepcion =
      req.user.role === "employee" &&
      ["employee", "all"].includes(original.targetRole);
    const esProfe =
      req.user.role === "trainer" &&
      ["trainer", "all"].includes(original.targetRole);
    const esParticipante =
      String(original.sender) === userIdStr ||
      (original.recipients || []).some((r) => String(r) === userIdStr);

    if (!esAdmin && !esRecepcion && !esProfe && !esParticipante) {
      return res
        .status(403)
        .json({ error: "Sin permiso para responder esta consulta." });
    }

    const msg = await Message.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          replies: {
            sender: req.user._id,
            body: body.trim(),
            createdAt: new Date(),
          },
        },
      },
      { new: true },
    )
      .populate("sender", "name role dni")
      .populate("recipients", "name role")
      .populate("replies.sender", "name role");

    res.json({ ok: true, message: msg });
  } catch (error) {
    res.status(500).json({ error: "No se pudo responder la consulta." });
  }
});

// =========================================================
// GESTIÓN DE SOCIOS Y STAFF
// =========================================================
router.get(
  "/users",
  protect,
  authorizeRoles("admin", "superadmin", "employee", "maintenance", "trainer"),
  async (req, res) => {
    try {
      const users = await User.find({
        role: { $ne: "superadmin" },
        isDeleted: { $ne: true },
      })
        .select("-password")
        .populate({
          path: "assignedTrainer",
          select: "name positionTitle",
          strictPopulate: false,
        })
        .sort({ role: 1, name: 1 })
        .lean();
      res.json({ ok: true, users });
    } catch (error) {
      res.status(500).json({ error: "Error al listar usuarios." });
    }
  },
);

router.put(
  "/users/:id/membership",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const target = await User.findById(req.params.id).select(
        "role isDeleted",
      );
      if (!target || target.isDeleted) {
        return res.status(404).json({ error: "Usuario no encontrado." });
      }
      if (target.role === "superadmin" && req.user.role !== "superadmin") {
        return res
          .status(403)
          .json({ error: "Sin permiso para modificar esta cuenta." });
      }

      const { addPoints, assignedTrainer, role, phone, email, name } = req.body;
      const update = {};

      if (assignedTrainer !== undefined) {
        update.assignedTrainer = assignedTrainer || null;
      }
      if (role && ["admin", "superadmin"].includes(req.user.role)) {
        if (role === "superadmin" && req.user.role !== "superadmin") {
          return res
            .status(403)
            .json({ error: "No podés asignar el rol superadmin." });
        }
        update.role = role;
      }
      if (phone !== undefined) update.phone = String(phone).trim();
      if (email !== undefined && String(email).trim()) {
        update.email = String(email).trim().toLowerCase();
      }
      if (name !== undefined && String(name).trim()) {
        update.name = String(name).trim();
      }

      const query = { $set: update };
      const pts = Number(addPoints || 0);

      if (pts !== 0) {
        const puedeDarPuntos =
          ["admin", "superadmin"].includes(req.user.role) ||
          req.user.permissions?.canGivePoints === true;
        if (!puedeDarPuntos) {
          return res
            .status(403)
            .json({ error: "No tenés permiso para ajustar puntos." });
        }

        const estado = await obtenerEstadoDesafios();
        if (!estado.pointsEnabled) {
          return res.status(400).json({
            error:
              "No hay un desafío ni el Ranking Anual activos. Iniciá uno primero.",
          });
        }

        const incPoints = {
          "points.redeemable": pts,
          "points.total": pts,
        };
        if (estado.weekly) incPoints["points.weekly"] = pts;
        if (estado.monthly) incPoints["points.monthly"] = pts;
        if (estado.annual) incPoints["points.annual"] = pts;

        query.$inc = incPoints;
      }

      const updatedUser = await User.findByIdAndUpdate(req.params.id, query, {
        new: true,
      }).select("-password");

      if (pts > 0) {
        await Transaction.create({
          type: "promo_bonus",
          client: req.params.id,
          staff: req.user._id,
          description: `Ajuste manual de puntos (+${pts} pts)`,
          amountARS: 0,
          pointsDelta: pts,
        });
      }

      res.json({ ok: true, user: updatedUser });
    } catch (error) {
      res
        .status(500)
        .json({ error: "No se pudo actualizar la ficha del usuario." });
    }
  },
);

module.exports = router;
