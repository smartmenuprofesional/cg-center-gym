const express = require("express");
const ClassSession = require("../models/ClassSession");
const User = require("../models/User");
const SiteConfig = require("../models/SiteConfig");
const Challenge = require("../models/Challenge");
const Transaction = require("../models/Transaction");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");

const router = express.Router();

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

const esStaffReservas = (user) =>
  ["admin", "superadmin", "employee", "trainer"].includes(user.role);

const camposUsuarioReserva = (user) =>
  esStaffReservas(user) ? "name dni avatar" : "name avatar";

const validarFechaISO = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor);

const getPopulatedClassById = (id, user) =>
  ClassSession.findById(id)
    .populate("trainer", "name avatar positionTitle")
    .populate("dateBookings.user", camposUsuarioReserva(user));

const getPopulatedClasses = async (
  user,
  filter = { isActive: { $ne: false } },
) => {
  const raw = await ClassSession.find(filter)
    .populate("trainer", "name avatar positionTitle")
    .populate("dateBookings.user", camposUsuarioReserva(user))
    .sort({ startTime: 1 });
  return ordenarClasesSemanal(raw);
};

// GET /api/classes -> Listar clases grupales
router.get("/", protect, async (req, res) => {
  try {
    const classes = await getPopulatedClasses(req.user);
    res.json({ ok: true, classes });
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
        category,
        dayOfWeek,
        startTime,
        endTime,
        trainer,
        capacity,
        maxCapacity,
        price,
        recurrenceType,
        recurrenceMonths,
        startDate,
        endDate,
        notes,
      } = req.body;

      if (!title || !dayOfWeek || !startTime) {
        return res
          .status(400)
          .json({ error: "Nombre, día y hora de inicio son obligatorios" });
      }

      const cupo = Math.max(1, Number(maxCapacity ?? capacity) || 15);

      const nuevaClase = await ClassSession.create({
        title: String(title).trim(),
        category: category || "funcional",
        dayOfWeek,
        startTime,
        endTime: endTime || "",
        trainer: trainer || null,
        maxCapacity: cupo,
        price:
          price !== undefined && price !== null ? String(price).trim() : "",
        recurrenceType: recurrenceType || "weekly",
        recurrenceMonths: Number(recurrenceMonths) || 1,
        startDate: startDate || "",
        endDate: endDate || "",
        notes: String(notes || "").trim(),
        isActive: true,
      });

      const populated = await getPopulatedClassById(nuevaClase._id, req.user);

      res.status(201).json({
        ok: true,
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
        category,
        dayOfWeek,
        startTime,
        endTime,
        trainer,
        capacity,
        maxCapacity,
        price,
        recurrenceType,
        recurrenceMonths,
        startDate,
        endDate,
        notes,
        isActive,
      } = req.body;

      const clase = await ClassSession.findById(req.params.id);
      if (!clase) {
        return res.status(404).json({ error: "Clase no encontrada" });
      }

      if (title !== undefined && String(title).trim()) {
        clase.title = String(title).trim();
      }
      if (category !== undefined) clase.category = category;
      if (dayOfWeek !== undefined) clase.dayOfWeek = dayOfWeek;
      if (startTime !== undefined) clase.startTime = startTime;
      if (endTime !== undefined) clase.endTime = endTime;
      if (trainer !== undefined) clase.trainer = trainer || null;
      if (maxCapacity !== undefined || capacity !== undefined) {
        clase.maxCapacity = Math.max(1, Number(maxCapacity ?? capacity) || 15);
      }
      if (price !== undefined) clase.price = String(price).trim();
      if (recurrenceType !== undefined) clase.recurrenceType = recurrenceType;
      if (recurrenceMonths !== undefined) {
        clase.recurrenceMonths = Number(recurrenceMonths) || 1;
      }
      if (startDate !== undefined) clase.startDate = startDate;
      if (endDate !== undefined) clase.endDate = endDate;
      if (notes !== undefined) clase.notes = String(notes).trim();
      if (isActive !== undefined) clase.isActive = Boolean(isActive);

      await clase.save();

      const populated = await getPopulatedClassById(clase._id, req.user);

      res.json({
        ok: true,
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
      res.json({ ok: true, mensaje: "Clase eliminada correctamente" });
    } catch (error) {
      console.error("Error eliminando clase:", error);
      res.status(500).json({ error: "Error al eliminar la clase" });
    }
  },
);

// POST /api/classes/:id/book -> Reservar lugar (propio o de un socio si opera staff)
router.post("/:id/book", protect, async (req, res) => {
  try {
    const dateStr = String(req.body.date || req.body.dateStr || "").trim();
    if (!validarFechaISO(dateStr)) {
      return res
        .status(400)
        .json({ error: "Falta una fecha válida de reserva (YYYY-MM-DD)." });
    }

    const rawTargetId = req.body.clientId || req.body.targetUserId;
    const reservaParaOtro =
      rawTargetId && String(rawTargetId) !== String(req.user._id);

    if (reservaParaOtro && !esStaffReservas(req.user)) {
      return res.status(403).json({
        error: "No tenés permiso para reservar en nombre de otro socio.",
      });
    }

    const targetUserId = reservaParaOtro ? rawTargetId : req.user._id;
    const [clase, targetUser] = await Promise.all([
      ClassSession.findById(req.params.id),
      User.findById(targetUserId).select("_id role isDeleted"),
    ]);

    if (!clase || clase.isActive === false) {
      return res.status(404).json({ error: "Clase no encontrada o inactiva." });
    }
    if (!targetUser || targetUser.isDeleted) {
      return res.status(404).json({ error: "Socio no encontrado." });
    }

    const inscriptosFecha = (clase.dateBookings || []).filter(
      (b) => b.date === dateStr,
    );

    const yaInscripto = inscriptosFecha.some(
      (b) => String(b.user) === String(targetUserId),
    );
    if (yaInscripto) {
      return res.status(400).json({
        error: reservaParaOtro
          ? "Ese socio ya tiene reservado su lugar para esta fecha."
          : "Ya tenés reservado tu lugar para esta fecha.",
      });
    }

    const cupoMaximo = clase.maxCapacity || 15;
    if (inscriptosFecha.length >= cupoMaximo) {
      return res.status(400).json({ error: "Cupo completo para esta fecha." });
    }

    let puntosGanados = 0;
    if (targetUser.role === "client") {
      const estado = await obtenerEstadoDesafios();
      const ptsConfig = Math.max(
        0,
        Number(estado.config?.pointsConfig?.classBooking ?? 15),
      );
      if (estado.pointsEnabled && ptsConfig > 0) {
        puntosGanados = ptsConfig;
        const inc = {
          "points.redeemable": puntosGanados,
          "points.total": puntosGanados,
        };
        if (estado.weekly) inc["points.weekly"] = puntosGanados;
        if (estado.monthly) inc["points.monthly"] = puntosGanados;
        if (estado.annual) inc["points.annual"] = puntosGanados;

        await User.findByIdAndUpdate(targetUserId, { $inc: inc });

        await Transaction.create({
          type: "promo_bonus",
          client: targetUserId,
          staff: req.user._id,
          description: `Reserva de clase: ${clase.title} (${dateStr}) (+${puntosGanados} pts)`,
          amountARS: 0,
          pointsDelta: puntosGanados,
        });
      }
    }

    clase.dateBookings.push({
      date: dateStr,
      user: targetUserId,
      pointsAwarded: puntosGanados,
    });
    await clase.save();

    const populated = await getPopulatedClassById(clase._id, req.user);

    res.json({
      ok: true,
      pointsAwarded: puntosGanados,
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

// POST /api/classes/:id/cancel -> Cancelar reserva (revierte puntos y transacción)
router.post("/:id/cancel", protect, async (req, res) => {
  try {
    const dateStr = String(req.body.date || req.body.dateStr || "").trim();
    if (!validarFechaISO(dateStr)) {
      return res
        .status(400)
        .json({ error: "Falta una fecha válida a cancelar (YYYY-MM-DD)." });
    }

    const rawTargetId = req.body.clientId || req.body.targetUserId;
    const cancelaParaOtro =
      rawTargetId && String(rawTargetId) !== String(req.user._id);

    if (cancelaParaOtro && !esStaffReservas(req.user)) {
      return res.status(403).json({
        error: "No tenés permiso para cancelar la reserva de otro socio.",
      });
    }

    const targetUserId = cancelaParaOtro ? rawTargetId : req.user._id;
    const clase = await ClassSession.findById(req.params.id);
    if (!clase) {
      return res.status(404).json({ error: "Clase no encontrada." });
    }

    const booking = (clase.dateBookings || []).find(
      (b) => b.date === dateStr && String(b.user) === String(targetUserId),
    );
    if (!booking) {
      return res
        .status(404)
        .json({ error: "No había una reserva activa para esa fecha." });
    }

    const puntosARevertir = Math.max(0, Number(booking.pointsAwarded || 0));

    clase.dateBookings = clase.dateBookings.filter(
      (b) => !(b.date === dateStr && String(b.user) === String(targetUserId)),
    );
    await clase.save();

    if (puntosARevertir > 0) {
      await Transaction.findOneAndDelete({
        type: "promo_bonus",
        client: targetUserId,
        description: `Reserva de clase: ${clase.title} (${dateStr}) (+${puntosARevertir} pts)`,
        pointsDelta: puntosARevertir,
      });

      const [estado, userDoc] = await Promise.all([
        obtenerEstadoDesafios(),
        User.findById(targetUserId),
      ]);

      if (userDoc && userDoc.points) {
        const keys = ["redeemable", "total"];
        if (estado.weekly) keys.push("weekly");
        if (estado.monthly) keys.push("monthly");
        if (estado.annual) keys.push("annual");

        keys.forEach((k) => {
          userDoc.points[k] = Math.max(
            0,
            (userDoc.points[k] || 0) - puntosARevertir,
          );
        });
        userDoc.markModified("points");
        await userDoc.save();
      }
    }

    const populated = await getPopulatedClassById(clase._id, req.user);

    res.json({
      ok: true,
      mensaje:
        puntosARevertir > 0
          ? `Reserva cancelada (-${puntosARevertir} pts)`
          : "Reserva cancelada",
      classSession: populated,
    });
  } catch (error) {
    console.error("Error cancelando reserva:", error);
    res.status(500).json({ error: "Error al cancelar la reserva" });
  }
});

module.exports = router;
