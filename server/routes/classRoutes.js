const express = require("express");
const ClassSession = require("../models/ClassSession");
const User = require("../models/User");
const SiteConfig = require("../models/SiteConfig");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");

const router = express.Router();

// Helper para traer clases con datos de profe e inscriptos poblados
const getPopulatedClasses = async (filter = { isActive: { $ne: false } }) => {
  return ClassSession.find(filter)
    .populate("trainer", "name avatarUrl positionTitle")
    .populate("dateBookings.user", "name dni avatarUrl")
    .sort({ startTime: 1 });
};

// GET /api/classes -> Listar clases grupales
router.get("/", protect, async (req, res) => {
  try {
    const classes = await getPopulatedClasses();
    res.json({ classes });
  } catch (error) {
    console.error("Error obteniendo clases:", error);
    res.status(500).json({ error: "Error al obtener las clases grupales" });
  }
});

// POST /api/classes -> Crear clase (Admin / SuperAdmin)
router.post(
  "/",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const {
        title,
        dayOfWeek,
        startTime,
        endTime,
        trainer,
        capacity,
        price,
        recurrenceType,
        startDate,
        endDate,
        notes,
      } = req.body;

      if (!title || !dayOfWeek || !startTime) {
        return res
          .status(400)
          .json({ error: "Nombre, día y hora de inicio son obligatorios" });
      }

      const nuevaClase = await ClassSession.create({
        title: title.trim(),
        dayOfWeek,
        startTime,
        endTime: endTime || "",
        trainer: trainer || null,
        capacity: Number(capacity) || 15,
        price: price ? String(price).trim() : "",
        recurrenceType: recurrenceType || "weekly",
        startDate: startDate || "",
        endDate: endDate || "",
        notes: notes || "",
        isActive: true,
      });

      const populated = await ClassSession.findById(nuevaClase._id)
        .populate("trainer", "name avatarUrl positionTitle")
        .populate("dateBookings.user", "name dni avatarUrl");

      res.status(201).json({
        mensaje: "Clase creada correctamente",
        classSession: populated,
      });
    } catch (error) {
      console.error("Error creando clase:", error);
      res.status(500).json({ error: "Error al crear la clase grupal" });
    }
  },
);

// PUT /api/classes/:id -> Editar clase (Admin / SuperAdmin)
router.put(
  "/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const {
        title,
        dayOfWeek,
        startTime,
        endTime,
        trainer,
        capacity,
        price,
        recurrenceType,
        startDate,
        endDate,
        notes,
        isActive,
      } = req.body;

      const clase = await ClassSession.findById(req.params.id);
      if (!clase) {
        return res.status(404).json({ error: "Clase no encontrada" });
      }

      if (title !== undefined) clase.title = title.trim();
      if (dayOfWeek !== undefined) clase.dayOfWeek = dayOfWeek;
      if (startTime !== undefined) clase.startTime = startTime;
      if (endTime !== undefined) clase.endTime = endTime;
      if (trainer !== undefined) clase.trainer = trainer || null;
      if (capacity !== undefined) clase.capacity = Number(capacity) || 15;
      if (price !== undefined) clase.price = String(price).trim();
      if (recurrenceType !== undefined) clase.recurrenceType = recurrenceType;
      if (startDate !== undefined) clase.startDate = startDate;
      if (endDate !== undefined) clase.endDate = endDate;
      if (notes !== undefined) clase.notes = notes;
      if (isActive !== undefined) clase.isActive = Boolean(isActive);

      await clase.save();

      const populated = await ClassSession.findById(clase._id)
        .populate("trainer", "name avatarUrl positionTitle")
        .populate("dateBookings.user", "name dni avatarUrl");

      res.json({
        mensaje: "Clase actualizada correctamente",
        classSession: populated,
      });
    } catch (error) {
      console.error("Error editando clase:", error);
      res.status(500).json({ error: "Error al actualizar la clase" });
    }
  },
);

// DELETE /api/classes/:id -> Eliminar clase (Admin / SuperAdmin)
router.delete(
  "/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const clase = await ClassSession.findByIdAndDelete(req.params.id);
      if (!clase) {
        return res.status(404).json({ error: "Clase no encontrada" });
      }
      res.json({ mensaje: "Clase eliminada correctamente" });
    } catch (error) {
      console.error("Error eliminando clase:", error);
      res.status(500).json({ error: "Error al eliminar la clase" });
    }
  },
);

// POST /api/classes/:id/book -> Reservar lugar en una fecha específica (YYYY-MM-DD)
router.post("/:id/book", protect, async (req, res) => {
  try {
    const dateStr = req.body.date || req.body.dateStr;
    if (!dateStr) {
      return res
        .status(400)
        .json({ error: "Falta la fecha de reserva (date)" });
    }

    const clase = await ClassSession.findById(req.params.id);
    if (!clase) {
      return res.status(404).json({ error: "Clase no encontrada" });
    }

    const inscriptosFecha = (clase.dateBookings || []).filter(
      (b) => b.date === dateStr,
    );

    const yaInscripto = inscriptosFecha.some(
      (b) => String(b.user) === String(req.user._id),
    );
    if (yaInscripto) {
      return res
        .status(400)
        .json({ error: "Ya tenés reservado tu lugar para esta fecha" });
    }

    if (inscriptosFecha.length >= (clase.capacity || 15)) {
      return res.status(400).json({ error: "Cupo completo para esta fecha" });
    }

    clase.dateBookings.push({
      date: dateStr,
      user: req.user._id,
    });
    await clase.save();

    // Sumar puntos por reserva de clase si la tabla anual está activa y la admin configuró > 0 pts
    let puntosGanados = 0;
    const config = await SiteConfig.findOne({ key: "main" }).lean();
    if (config?.annualRankingStarted) {
      puntosGanados = Number(config.pointsConfig?.classBooking ?? 15);
      if (puntosGanados > 0) {
        await User.findByIdAndUpdate(req.user._id, {
          $inc: {
            "points.weekly": puntosGanados,
            "points.monthly": puntosGanados,
            "points.annual": puntosGanados,
            "points.redeemable": puntosGanados,
            "points.total": puntosGanados,
          },
        });
      }
    }

    const populated = await ClassSession.findById(clase._id)
      .populate("trainer", "name avatarUrl positionTitle")
      .populate("dateBookings.user", "name dni avatarUrl");

    res.json({
      mensaje:
        puntosGanados > 0
          ? `¡Lugar reservado! +${puntosGanados} pts`
          : "¡Lugar reservado con éxito!",
      classSession: populated,
    });
  } catch (error) {
    console.error("Error reservando clase:", error);
    res.status(500).json({ error: "Error al reservar lugar en la clase" });
  }
});

// POST /api/classes/:id/cancel -> Cancelar reserva de una fecha
router.post("/:id/cancel", protect, async (req, res) => {
  try {
    const dateStr = req.body.date || req.body.dateStr;
    if (!dateStr) {
      return res.status(400).json({ error: "Falta la fecha a cancelar" });
    }

    const clase = await ClassSession.findById(req.params.id);
    if (!clase) {
      return res.status(404).json({ error: "Clase no encontrada" });
    }

    const antes = clase.dateBookings.length;
    clase.dateBookings = clase.dateBookings.filter(
      (b) => !(b.date === dateStr && String(b.user) === String(req.user._id)),
    );

    if (clase.dateBookings.length === antes) {
      return res
        .status(404)
        .json({ error: "No tenías una reserva activa en esa fecha" });
    }

    await clase.save();

    const populated = await ClassSession.findById(clase._id)
      .populate("trainer", "name avatarUrl positionTitle")
      .populate("dateBookings.user", "name dni avatarUrl");

    res.json({
      mensaje: "Reserva cancelada",
      classSession: populated,
    });
  } catch (error) {
    console.error("Error cancelando reserva:", error);
    res.status(500).json({ error: "Error al cancelar la reserva" });
  }
});

module.exports = router;
