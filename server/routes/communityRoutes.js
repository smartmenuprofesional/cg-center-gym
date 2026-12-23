const express = require("express");
const multer = require("multer");
const Post = require("../models/Post");
const Message = require("../models/Message");
const User = require("../models/User");
const SiteConfig = require("../models/SiteConfig");
const Transaction = require("../models/Transaction");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");
const { subirImagenCloudinary } = require("../config/cloudinary");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const HORAS_24_MS = 24 * 60 * 60 * 1000;

// =========================================================
// RANKING ANUAL DE SOCIOS
// =========================================================
router.get("/ranking", protect, async (req, res) => {
  try {
    const [config, ranking] = await Promise.all([
      SiteConfig.findOne({ key: "main" }).lean(),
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
      annualRankingStarted: Boolean(config?.annualRankingStarted),
      annualRankingStartedAt: config?.annualRankingStartedAt || null,
      communityPostPoints: config?.pointsConfig?.communityPost ?? 20,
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
      const cfg = await SiteConfig.findOne({ key: "main" }).lean();
      const rankingIniciado = Boolean(cfg?.annualRankingStarted);
      const ptsPost = Number(cfg?.pointsConfig?.communityPost ?? 20);

      if (rankingIniciado && ptsPost > 0) {
        await User.findByIdAndUpdate(req.user._id, {
          $inc: {
            "points.weekly": ptsPost,
            "points.monthly": ptsPost,
            "points.annual": ptsPost,
            "points.redeemable": ptsPost,
            "points.total": ptsPost,
          },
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
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "Publicación no encontrada." });
    }

    const userIdStr = String(req.user._id);
    const clapsActuales = Array.isArray(post.claps)
      ? post.claps.filter(Boolean).map((id) => String(id))
      : [];

    const yaApoyo = clapsActuales.includes(userIdStr);
    const nuevosClaps = yaApoyo
      ? clapsActuales.filter((id) => id !== userIdStr)
      : [...clapsActuales, userIdStr];

    await Post.findByIdAndUpdate(post._id, {
      $set: { claps: nuevosClaps },
    });

    res.json({ ok: true, clapsCount: nuevosClaps.length });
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
    const filtro =
      req.user.role === "client"
        ? {
            targetRole: { $ne: "direct" },
            $or: [{ expiresAt: { $gt: ahora } }, { expiresAt: null }],
            $and: [
              { $or: [{ sender: req.user._id }, { recipients: req.user._id }] },
            ],
          }
        : req.user.role === "trainer"
          ? {
              targetRole: { $ne: "direct" },
              $or: [{ expiresAt: { $gt: ahora } }, { expiresAt: null }],
              $and: [
                {
                  $or: [
                    { recipients: req.user._id },
                    { targetRole: "trainer" },
                    { targetRole: "all" },
                  ],
                },
              ],
            }
          : {
              targetRole: { $ne: "direct" },
              $or: [{ expiresAt: { $gt: ahora } }, { expiresAt: null }],
            };

    const messages = await Message.find(filtro)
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

    const msg = await Message.create({
      sender: req.user._id,
      targetRole: targetRole || "employee",
      recipients: recipientId ? [recipientId] : [],
      body: body.trim(),
      expiresAt: new Date(Date.now() + HORAS_24_MS),
    });

    res.status(201).json({ ok: true, message: msg });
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
    );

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
      const { addPoints, assignedTrainer, role, phone, email, name } = req.body;
      const update = {};

      if (assignedTrainer !== undefined)
        update.assignedTrainer = assignedTrainer || null;
      if (role && ["admin", "superadmin"].includes(req.user.role))
        update.role = role;
      if (phone !== undefined) update.phone = String(phone).trim();
      if (email !== undefined && String(email).trim())
        update.email = String(email).trim().toLowerCase();
      if (name !== undefined && String(name).trim())
        update.name = String(name).trim();

      const cfg = await SiteConfig.findOne({ key: "main" }).lean();
      const rankingIniciado = Boolean(cfg?.annualRankingStarted);

      const query = { $set: update };
      if (addPoints && Number(addPoints) !== 0) {
        if (!rankingIniciado) {
          return res.status(400).json({
            error:
              "El Ranking Anual aún no inició. Administración debe dar el OK primero.",
          });
        }
        const pts = Number(addPoints);
        query.$inc = {
          "points.weekly": pts,
          "points.monthly": pts,
          "points.annual": pts,
          "points.redeemable": pts,
          "points.total": pts,
        };
      }

      const updatedUser = await User.findByIdAndUpdate(req.params.id, query, {
        new: true,
      }).select("-password");

      if (rankingIniciado && addPoints && Number(addPoints) > 0) {
        await Transaction.create({
          type: "promo_bonus",
          client: req.params.id,
          staff: req.user._id,
          description: `Ajuste manual de puntos (+${Number(addPoints)} pts)`,
          amountARS: 0,
          pointsDelta: Number(addPoints),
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
