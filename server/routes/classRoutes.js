const express = require("express");
const ClassSession = require("../models/ClassSession");
const User = require("../models/User");
const SiteConfig = require("../models/SiteConfig");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");

const router = express.Router();

const DIAS_POR_INDICE = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const calcularFechaFin = (startDate, recurrenceType, recurrenceMonths) => {
  if (!startDate) return { diaCalc: null, endDateCalc: "" };
  const [y, m, d] = startDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const nombreDia = DIAS_POR_INDICE[dt.getDay()];
  const diaCalc = nombreDia && nombreDia !== "Domingo" ? nombreDia : null;

  const rep = recurrenceType || "weekly";
  const fin = new Date(y, m - 1, d);
  if (rep === "weekly") {
    fin.setDate(fin.getDate() + 7);
  } else if (rep === "monthly") {
    fin.setMonth(fin.getMonth() + (Number(recurrenceMonths) || 1));
  } else if (rep === "annual") {
    fin.setFullYear(fin.getFullYear() + 1);
  }

  const endDateCalc = `${fin.getFullYear()}-${String(fin.getMonth() + 1).padStart(2, "0")}-${String(fin.getDate()).padStart(2, "0")}`;
  return { diaCalc, endDateCalc };
};

// GET /api/classes -> Público o autenticado para ver grilla semanal
router.get("/", async (req, res) => {
  try {
    const classes = await ClassSession.find({ isActive: { $ne: false } })
      .populate("trainer", "name avatar role positionTitle")
      .populate("bookedUsers", "name avatar")
      .populate("dateBookings.user", "name avatar dni")
      .sort({ dayOfWeek: 1, startTime: 1 });

    res.json({ ok: true, classes });
  } catch (error) {
    console.error("Error listando clases:", error);
    res.status(500).json({ error: "Error al obtener la grilla de clases." });
  }
});

// POST /api/classes -> Crear clase con fecha de calendario, reloj, recurrencia y precio
router.post(
  "/",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const {
        title,
        category,
        dayOfWeek,
        startDate,
        startTime,
        endTime,
        recurrenceType,
        recurrenceMonths,
        price,
        trainer,
        maxCapacity,
      } = req.body;

      if (!title || !startTime) {
        return res
          .status(400)
          .json({ error: "Nombre de clase y horario son obligatorios." });
      }

      const { diaCalc, endDateCalc } = calcularFechaFin(
        startDate,
        recurrenceType,
        recurrenceMonths,
      );
      const diaFinal = diaCalc || dayOfWeek;

      if (!diaFinal) {
        return res
          .status(400)
          .json({ error: "Seleccioná un día válido (Lunes a Sábado)." });
      }

      const nuevaClase = await ClassSession.create({
        title: title.trim(),
        category: category || "funcional",
        dayOfWeek: diaFinal,
        startDate: startDate || "",
        endDate: endDateCalc,
        recurrenceType: recurrenceType || "weekly",
        recurrenceMonths: Number(recurrenceMonths) || 1,
        price: (price || "").trim(),
        startTime,
        endTime: endTime || "",
        trainer: trainer || null,
        maxCapacity: Number(maxCapacity) || 15,
      });

      const poblada = await ClassSession.findById(nuevaClase._id).populate(
        "trainer",
        "name avatar role positionTitle",
      );
      res.status(201).json({ ok: true, classSession: poblada });
    } catch (error) {
      console.error("Error creando clase:", error);
      res.status(500).json({ error: "No se pudo crear la clase." });
    }
  },
);

// PUT /api/classes/:id -> Editar una clase existente
router.put(
  "/:id",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const existente = await ClassSession.findById(req.params.id);
      if (!existente) {
        return res.status(404).json({ error: "Clase no encontrada." });
      }

      const {
        title,
        category,
        dayOfWeek,
        startDate,
        startTime,
        endTime,
        recurrenceType,
        recurrenceMonths,
        price,
        trainer,
        maxCapacity,
      } = req.body;

      if (title !== undefined) existente.title = title.trim();
      if (category !== undefined) existente.category = category;
      if (startTime !== undefined) existente.startTime = startTime;
      if (endTime !== undefined) existente.endTime = endTime;
      if (price !== undefined) existente.price = String(price).trim();
      if (trainer !== undefined) existente.trainer = trainer || null;
      if (maxCapacity !== undefined)
        existente.maxCapacity = Number(maxCapacity) || 15;
      if (recurrenceType !== undefined)
        existente.recurrenceType = recurrenceType;
      if (recurrenceMonths !== undefined)
        existente.recurrenceMonths = Number(recurrenceMonths) || 1;

      if (startDate !== undefined) {
        existente.startDate = startDate;
        if (startDate) {
          const { diaCalc, endDateCalc } = calcularFechaFin(
            startDate,
            existente.recurrenceType,
            existente.recurrenceMonths,
          );
          if (diaCalc) existente.dayOfWeek = diaCalc;
          existente.endDate = endDateCalc;
        }
      }

      if (dayOfWeek !== undefined && !startDate) {
        existente.dayOfWeek = dayOfWeek;
      }

      await existente.save();
      const poblada = await ClassSession.findById(existente._id).populate(
        "trainer",
        "name avatar role positionTitle",
      );

      res.json({ ok: true, classSession: poblada });
    } catch (error) {
      console.error("Error editando clase:", error);
      res.status(500).json({ error: "No se pudo actualizar la clase." });
    }
  },
);

// POST /api/classes/:id/toggle-book -> Reservar o cancelar en una fecha concreta del calendario
router.post("/:id/toggle-book", protect, async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id);
    if (!session || session.isActive === false) {
      return res.status(404).json({ error: "Clase no encontrada." });
    }

    const config = await SiteConfig.findOne({ key: "main" }).lean();
    const ptsClase = config?.pointsConfig?.classBooking ?? 15;

    const userId = req.user._id.toString();
    const dateStr = (req.body?.dateStr || "").trim();

    if (dateStr) {
      const yaEnFecha = (session.dateBookings || []).some(
        (b) => b.date === dateStr && b.user?.toString() === userId,
      );

      if (yaEnFecha) {
        session.dateBookings = session.dateBookings.filter(
          (b) => !(b.date === dateStr && b.user?.toString() === userId),
        );
        await session.save();
        return res.json({ ok: true, action: "cancelled" });
      }

      const inscriptosFecha = (session.dateBookings || []).filter(
        (b) => b.date === dateStr,
      ).length;
      if (inscriptosFecha >= session.maxCapacity) {
        return res.status(400).json({ error: "Cupo completo para esa fecha." });
      }

      session.dateBookings.push({ date: dateStr, user: req.user._id });
      await session.save();

      if (req.user.role === "client") {
        await User.findByIdAndUpdate(req.user._id, {
          $inc: {
            "points.weekly": ptsClase,
            "points.monthly": ptsClase,
            "points.annual": ptsClase,
            "points.redeemable": ptsClase,
            "points.total": ptsClase,
          },
        });
      }

      return res.json({
        ok: true,
        action: "booked",
        pointsAwarded: ptsClase,
      });
    }

    // Fallback sin fecha específica
    const yaInscripto = session.bookedUsers.some(
      (id) => id.toString() === userId,
    );

    if (yaInscripto) {
      session.bookedUsers = session.bookedUsers.filter(
        (id) => id.toString() !== userId,
      );
      await session.save();
      return res.json({
        ok: true,
        action: "cancelled",
        bookedCount: session.bookedUsers.length,
      });
    }

    if (session.bookedUsers.length >= session.maxCapacity) {
      return res
        .status(400)
        .json({ error: "Cupo completo para este horario." });
    }

    session.bookedUsers.push(req.user._id);
    await session.save();

    if (req.user.role === "client") {
      await User.findByIdAndUpdate(req.user._id, {
        $inc: {
          "points.weekly": ptsClase,
          "points.monthly": ptsClase,
          "points.annual": ptsClase,
          "points.redeemable": ptsClase,
          "points.total": ptsClase,
        },
      });
    }

    res.json({
      ok: true,
      action: "booked",
      bookedCount: session.bookedUsers.length,
      pointsAwarded: ptsClase,
    });
  } catch (error) {
    console.error("Error en reserva:", error);
    res.status(500).json({ error: "Error al procesar la reserva." });
  }
});

// DELETE /api/classes/:id
router.delete(
  "/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      await ClassSession.findByIdAndUpdate(req.params.id, { isActive: false });
      res.json({ ok: true, mensaje: "Clase eliminada de la grilla." });
    } catch (error) {
      res.status(500).json({ error: "No se pudo eliminar la clase." });
    }
  },
);

module.exports = router;
