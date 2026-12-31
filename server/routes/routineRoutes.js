const express = require("express");
const multer = require("multer");
const Routine = require("../models/Routine");
const User = require("../models/User");
const Message = require("../models/Message");
const Machine = require("../models/Machine");
const { protect } = require("../middlewares/authMiddleware");
const { cloudinary, subirImagenCloudinary } = require("../config/cloudinary");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const tienePermisoRutinasStaff = (user) =>
  ["admin", "superadmin"].includes(user.role) ||
  user.permissions?.canCreateRoutines === true;

// GET /api/routines -> Trae rutinas del socio logueado (o de un cliente si consulta staff)
router.get("/", protect, async (req, res) => {
  try {
    const filtro = { isActive: true };

    if (req.user.role === "client") {
      filtro.client = req.user._id;
    } else if (req.query.clientId) {
      filtro.client = req.query.clientId;
    }

    const routines = await Routine.find(filtro)
      .populate("client", "name email avatar")
      .populate("trainer", "name positionTitle avatar")
      .sort({ createdAt: -1 });

    res.json({ ok: true, routines });
  } catch (error) {
    console.error("Error obteniendo rutinas:", error);
    res.status(500).json({ error: "Error al cargar las rutinas." });
  }
});

// POST /api/routines -> Crear rutina (Cliente para sí mismo, o Staff autorizado para un socio)
router.post("/", protect, async (req, res) => {
  try {
    const { title, clientId, exercises } = req.body;
    const esCliente = req.user.role === "client";
    const puedeArmar = esCliente || tienePermisoRutinasStaff(req.user);

    if (!puedeArmar) {
      return res.status(403).json({
        error:
          "No tenés permiso habilitado para armar rutinas. Solicitalo a Administración.",
      });
    }

    const destinoCliente = esCliente ? req.user._id : clientId;

    if (
      !title ||
      !String(title).trim() ||
      !destinoCliente ||
      !Array.isArray(exercises) ||
      exercises.length === 0
    ) {
      return res
        .status(400)
        .json({ error: "Título y al menos un ejercicio son obligatorios." });
    }

    if (!esCliente) {
      const socioExiste = await User.findOne({
        _id: destinoCliente,
        role: "client",
        isDeleted: { $ne: true },
      }).select("_id");

      if (!socioExiste) {
        return res.status(404).json({ error: "Socio no encontrado." });
      }
    }

    const rutina = await Routine.create({
      title: String(title).trim(),
      client: destinoCliente,
      trainer: esCliente ? null : req.user._id,
      exercises,
    });

    // Si alguien del staff autorizado arma la rutina, queda vinculado como trainer de referencia
    if (!esCliente) {
      await User.findByIdAndUpdate(destinoCliente, {
        $set: { assignedTrainer: req.user._id },
      });
      await Message.deleteMany({
        sender: destinoCliente,
        subject: "Solicitud de Rutina",
        recipients: req.user._id,
      });
    }

    const poblada = await Routine.findById(rutina._id)
      .populate("client", "name email avatar")
      .populate("trainer", "name positionTitle avatar");

    res.status(201).json({ ok: true, routine: poblada });
  } catch (error) {
    console.error("Error creando rutina:", error);
    res.status(500).json({ error: "No se pudo guardar la rutina." });
  }
});

// POST /api/routines/request -> Socio elige un profesor y le solicita su rutina
router.post("/request", protect, async (req, res) => {
  try {
    const { trainerId, goal, scheduleNote } = req.body;
    if (!trainerId) {
      return res
        .status(400)
        .json({ error: "Seleccioná el profesor con el que querés entrenar." });
    }

    const trainer = await User.findById(trainerId);
    if (!trainer || trainer.isDeleted) {
      return res
        .status(404)
        .json({ error: "El profesor seleccionado no está disponible." });
    }

    await User.findByIdAndUpdate(req.user._id, {
      $set: { assignedTrainer: trainer._id },
    });

    const detalle = [
      `Solicitud de rutina de ${req.user.name}${req.user.dni ? ` (DNI ${req.user.dni})` : ""}`,
      goal ? `Objetivo: ${String(goal).trim()}` : "",
      scheduleNote ? `Horario habitual: ${String(scheduleNote).trim()}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    await Message.create({
      sender: req.user._id,
      targetRole: "trainer",
      recipients: [trainer._id],
      subject: "Solicitud de Rutina",
      body: detalle,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    res.json({
      ok: true,
      assignedTrainer: {
        _id: trainer._id,
        name: trainer.name,
        positionTitle: trainer.positionTitle,
      },
    });
  } catch (error) {
    console.error("Error solicitando rutina:", error);
    res
      .status(500)
      .json({ error: "No se pudo enviar la solicitud al profesor." });
  }
});

// PUT /api/routines/:id -> Editar título o ejercicios (socio dueño o staff con permiso)
router.put("/:id", protect, async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine || !routine.isActive) {
      return res.status(404).json({ error: "Rutina no encontrada." });
    }

    const esDuenio = String(routine.client) === String(req.user._id);
    if (!esDuenio && !tienePermisoRutinasStaff(req.user)) {
      return res
        .status(403)
        .json({ error: "No tenés permiso para editar esta rutina." });
    }

    const { title, exercises } = req.body;
    if (title !== undefined && String(title).trim()) {
      routine.title = String(title).trim();
    }
    if (Array.isArray(exercises) && exercises.length > 0) {
      routine.exercises = exercises;
    }

    await routine.save();

    const poblada = await Routine.findById(routine._id)
      .populate("client", "name email avatar")
      .populate("trainer", "name positionTitle avatar");

    res.json({ ok: true, routine: poblada });
  } catch (error) {
    console.error("Error editando rutina:", error);
    res.status(500).json({ error: "No se pudo actualizar la rutina." });
  }
});

// DELETE /api/routines/:id -> Eliminar rutina (socio dueño o staff con permiso)
router.delete("/:id", protect, async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine || !routine.isActive) {
      return res.status(404).json({ error: "Rutina no encontrada." });
    }

    const esDuenio = String(routine.client) === String(req.user._id);
    if (!esDuenio && !tienePermisoRutinasStaff(req.user)) {
      return res
        .status(403)
        .json({ error: "No tenés permiso para eliminar esta rutina." });
    }

    routine.isActive = false;
    await routine.save();

    res.json({ ok: true });
  } catch (error) {
    console.error("Error eliminando rutina:", error);
    res.status(500).json({ error: "No se pudo eliminar la rutina." });
  }
});

// PUT /api/routines/:id/exercises/:exerciseId/toggle -> Marcar ejercicio completado
router.put("/:id/exercises/:exerciseId/toggle", protect, async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine || !routine.isActive) {
      return res.status(404).json({ error: "Rutina no encontrada." });
    }

    const esDuenio = String(routine.client) === String(req.user._id);
    if (!esDuenio && !tienePermisoRutinasStaff(req.user)) {
      return res
        .status(403)
        .json({ error: "No tenés permiso para modificar esta rutina." });
    }

    const ejercicio = routine.exercises.id(req.params.exerciseId);
    if (!ejercicio) {
      return res.status(404).json({ error: "Ejercicio no encontrado." });
    }

    ejercicio.completed = !ejercicio.completed;
    await routine.save();

    res.json({ ok: true, routine });
  } catch (error) {
    console.error("Error marcando ejercicio:", error);
    res.status(500).json({ error: "No se pudo actualizar el ejercicio." });
  }
});

// POST /api/routines/:id/exercises/:exerciseId/image -> Subir foto puntual a un ejercicio de una rutina
router.post(
  "/:id/exercises/:exerciseId/image",
  protect,
  upload.single("imagen"),
  async (req, res) => {
    try {
      if (!tienePermisoRutinasStaff(req.user)) {
        return res.status(403).json({
          error: "No tenés permiso habilitado para editar fotos de rutinas.",
        });
      }

      if (!req.file) {
        return res
          .status(400)
          .json({ error: "No se envió ninguna foto de máquina." });
      }

      const routine = await Routine.findById(req.params.id);
      if (!routine || !routine.isActive) {
        return res.status(404).json({ error: "Rutina no encontrada." });
      }

      const ejercicio = routine.exercises.id(req.params.exerciseId);
      if (!ejercicio) {
        return res.status(404).json({ error: "Ejercicio no encontrado." });
      }

      // No destruir la imagen en Cloudinary si pertenece al catálogo global de máquinas
      if (ejercicio.machineImage && ejercicio.machineImage.public_id) {
        const esFotoDeCatalogo = await Machine.exists({
          "image.public_id": ejercicio.machineImage.public_id,
        });
        if (!esFotoDeCatalogo) {
          await cloudinary.uploader
            .destroy(ejercicio.machineImage.public_id)
            .catch(() => {});
        }
      }

      const resultado = await subirImagenCloudinary(
        req.file.buffer,
        "maquinas",
      );
      ejercicio.machineImage = {
        url: resultado.secure_url,
        public_id: resultado.public_id,
      };
      await routine.save();

      res.json({ ok: true, machineImage: ejercicio.machineImage, routine });
    } catch (error) {
      console.error("Error subiendo foto de máquina:", error);
      res
        .status(500)
        .json({ error: "No se pudo subir la foto de la máquina." });
    }
  },
);

module.exports = router;
