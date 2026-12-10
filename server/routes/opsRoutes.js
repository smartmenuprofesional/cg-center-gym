const express = require("express");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const User = require("../models/User");
const Product = require("../models/Product");
const Transaction = require("../models/Transaction");
const Message = require("../models/Message");
const Post = require("../models/Post");
const Challenge = require("../models/Challenge");
const Feedback = require("../models/Feedback");
const SiteConfig = require("../models/SiteConfig");
const { protect, authorizeRoles } = require("../middlewares/authMiddleware");
const { subirImagenCloudinary } = require("../config/cloudinary");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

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

const obtenerReglasPuntos = async () => {
  const config = await SiteConfig.findOne({ key: "main" }).lean();
  return {
    onTimeRenewal: config?.pointsConfig?.onTimeRenewal ?? 100,
    googleReview: config?.pointsConfig?.googleReview ?? 50,
    igStory: config?.pointsConfig?.igStory ?? 10,
    classBooking: config?.pointsConfig?.classBooking ?? 15,
    communityPost: config?.pointsConfig?.communityPost ?? 20,
  };
};

// =========================================================
// 1. GESTIÓN DE PERSONAL, TURNOS (LUN-SÁB) Y PERMISOS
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
        },
        workSchedule: {
          days: Array.isArray(workSchedule?.days)
            ? workSchedule.days
            : ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
          startTime: workSchedule?.startTime || "06:00",
          endTime: workSchedule?.endTime || "23:59",
          shiftLabel: workSchedule?.shiftLabel || "",
        },
        membership: { status: "active", plan: "Staff CG" },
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
        update["permissions.canCreateRoutines"] = Boolean(
          permissions.canCreateRoutines,
        );
        update["permissions.canGivePoints"] = Boolean(
          permissions.canGivePoints,
        );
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
// 2. CLIENTES: APROBACIÓN, CALCULADORA DE CUOTAS CON DESCUENTO, BONOS Y DNI
// =========================================================
router.post(
  "/clients/:id/approve",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const client = await User.findById(req.params.id);
      if (!client || client.role !== "client") {
        return res
          .status(404)
          .json({ error: "Solicitud de socio no encontrada." });
      }

      client.approvalStatus = "approved";

      if (req.body.activateMembership) {
        const hoy = new Date();
        const vencimiento = new Date(hoy.getTime() + 30 * 24 * 60 * 60 * 1000);
        const monto = Number(req.body.amountARS) || 45000;
        const reglas = await obtenerReglasPuntos();
        const ptsAlta = reglas.onTimeRenewal;

        client.membership = {
          status: "active",
          plan: "Pase Libre Mensual",
          planPrice: monto,
          paidAmount: monto,
          balanceDue: 0,
          creditBalance: 0,
          dueDate: vencimiento,
          graceClassesUsed: 0,
        };
        sumarPuntosGlobales(client, ptsAlta);
        client.renewalHistory.push({
          paidAt: hoy,
          year: hoy.getFullYear(),
          month: hoy.getMonth() + 1,
          plan: "Pase Libre Mensual",
          amount: monto,
          onTime: true,
          pointsAwarded: ptsAlta,
        });

        await Transaction.create({
          type: "membership",
          client: client._id,
          staff: req.user._id,
          description: `Alta de Socio + Cuota Mensual (+${ptsAlta} pts)`,
          amountARS: monto,
          pointsDelta: ptsAlta,
          onTimeBonus: true,
        });
      }

      await client.save();
      res.json({ ok: true, client });
    } catch (error) {
      res.status(500).json({ error: "No se pudo aprobar la solicitud." });
    }
  },
);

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

// Cobro inteligente: exacto, parcial, excedente o con descuento % por premio/promo
router.post("/clients/:id/renew", protect, async (req, res) => {
  try {
    const puedeCobrar =
      ["admin", "superadmin"].includes(req.user.role) ||
      req.user.permissions?.canGivePoints === true;
    if (!puedeCobrar) {
      return res
        .status(403)
        .json({ error: "No tenés permiso para registrar cobros de cuotas." });
    }

    const { plan, planPrice, amountARS, discountPercent } = req.body;
    const client = await User.findById(req.params.id);
    if (!client) {
      return res.status(404).json({ error: "Cliente no encontrado." });
    }

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const vencimientoActual = client.membership?.dueDate
      ? new Date(client.membership.dueDate)
      : hoy;
    vencimientoActual.setHours(0, 0, 0, 0);

    const nombrePlan = plan || client.membership?.plan || "Pase Libre Mensual";
    const precioBase =
      Number(planPrice) || client.membership?.planPrice || 45000;
    const deudaPrevia = client.membership?.balanceDue || 0;
    const saldoFavorPrevio = client.membership?.creditBalance || 0;

    const totalACubrir = deudaPrevia > 0 ? deudaPrevia : precioBase;

    // Aplicar porcentaje de descuento (0 a 100%)
    const descuentoPct = Math.min(
      100,
      Math.max(0, Number(discountPercent) || 0),
    );
    const montoDescuento = Math.round((totalACubrir * descuentoPct) / 100);
    const totalConDescuento = Math.max(0, totalACubrir - montoDescuento);

    const netoRequerido = Math.max(0, totalConDescuento - saldoFavorPrevio);
    const pagoActual =
      amountARS !== undefined && amountARS !== ""
        ? Number(amountARS)
        : netoRequerido;

    let nuevoSaldoPendiente = 0;
    let nuevoSaldoFavor = 0;
    let esParcial = false;

    if (pagoActual < netoRequerido) {
      nuevoSaldoPendiente = netoRequerido - pagoActual;
      esParcial = true;
    } else if (pagoActual > netoRequerido) {
      nuevoSaldoFavor = pagoActual - netoRequerido;
    }

    const reglas = await obtenerReglasPuntos();
    const ptsCuotaAlDia = reglas.onTimeRenewal;
    const pagoATiempo = hoy.getTime() <= vencimientoActual.getTime();
    const puntosGanados = !esParcial && pagoATiempo ? ptsCuotaAlDia : 0;

    let nuevoVencimiento = client.membership?.dueDate || hoy;
    if (deudaPrevia === 0) {
      const baseNuevaFecha = pagoATiempo ? vencimientoActual : hoy;
      nuevoVencimiento = new Date(
        baseNuevaFecha.getTime() + 30 * 24 * 60 * 60 * 1000,
      );
    }

    client.membership = {
      status: "active",
      plan: nombrePlan,
      planPrice: precioBase,
      paidAmount:
        (deudaPrevia > 0 ? client.membership?.paidAmount || 0 : 0) + pagoActual,
      balanceDue: nuevoSaldoPendiente,
      creditBalance: nuevoSaldoFavor,
      dueDate: nuevoVencimiento,
      graceClassesUsed: 0,
    };

    if (puntosGanados > 0) {
      sumarPuntosGlobales(client, puntosGanados);
    }

    client.renewalHistory.push({
      paidAt: new Date(),
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      plan: nombrePlan,
      amount: pagoActual,
      isPartial: esParcial,
      onTime: pagoATiempo,
      pointsAwarded: puntosGanados,
    });

    await client.save();

    const tagDescuento = descuentoPct > 0 ? ` · Desc. ${descuentoPct}%` : "";
    let detalleTx = `${nombrePlan}${tagDescuento} · Pago $${pagoActual.toLocaleString("es-AR")}`;
    if (esParcial) {
      detalleTx += ` (Parcial · Resta $${nuevoSaldoPendiente.toLocaleString("es-AR")})`;
    } else if (nuevoSaldoFavor > 0) {
      detalleTx += ` (Al día · Saldo a favor $${nuevoSaldoFavor.toLocaleString("es-AR")})`;
    } else {
      detalleTx += pagoATiempo
        ? ` (Total al día · +${ptsCuotaAlDia} pts)`
        : " (Total regularizado · 0 pts)";
    }

    await Transaction.create({
      type: "membership",
      client: client._id,
      staff: req.user._id,
      description: detalleTx,
      amountARS: pagoActual,
      pointsDelta: puntosGanados,
      onTimeBonus: pagoATiempo && !esParcial,
    });

    res.json({
      ok: true,
      onTime: pagoATiempo,
      isPartial: esParcial,
      discountPercent: descuentoPct,
      balanceDue: nuevoSaldoPendiente,
      creditBalance: nuevoSaldoFavor,
      pointsAwarded: puntosGanados,
      client,
    });
  } catch (error) {
    console.error("Error renovando cuota:", error);
    res.status(500).json({ error: "Error al registrar el pago de cuota." });
  }
});

// Bonificaciones verificadas en mostrador (Historia IG / Reseña Google con reglas configurables)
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

    const { promoType } = req.body;
    const client = await User.findById(req.params.id);
    if (!client) {
      return res.status(404).json({ error: "Socio no encontrado." });
    }

    if (!client.promoTracking) {
      client.promoTracking = { googleReviewClaimed: false, igStoryDates: [] };
    }

    const reglas = await obtenerReglasPuntos();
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
      type: "product_sale",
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

router.post("/clients/:id/grace-class", protect, async (req, res) => {
  try {
    const client = await User.findById(req.params.id);
    if (!client) {
      return res.status(404).json({ error: "Cliente no encontrado." });
    }

    const actuales = client.membership?.graceClassesUsed || 0;
    client.membership.graceClassesUsed = actuales + 1;
    client.membership.status = "due";
    await client.save();

    res.json({
      ok: true,
      graceClassesUsed: client.membership.graceClassesUsed,
      client,
    });
  } catch (error) {
    res
      .status(500)
      .json({ error: "No se pudo registrar la clase en tolerancia." });
  }
});

router.post(
  "/clients/:id/reset-password-dni",
  protect,
  authorizeRoles("admin", "superadmin", "employee"),
  async (req, res) => {
    try {
      const client = await User.findById(req.params.id);
      if (!client || !client.dni) {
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
// 3. PRODUCTOS, REGLAS DE PUNTOS, VENTAS, CANJES Y RESUMEN FINANCIERO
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

router.post(
  "/products",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const { name, price, pointsAwarded, isRedeemable, redeemCostPoints } =
        req.body;
      if (!name || price === undefined) {
        return res
          .status(400)
          .json({ error: "Nombre y precio son obligatorios." });
      }
      const product = await Product.create({
        name: name.trim(),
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
  },
);

router.put(
  "/products/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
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
  },
);

router.delete(
  "/products/:id",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      await Product.findByIdAndUpdate(req.params.id, { isActive: false });
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: "No se pudo eliminar el producto." });
    }
  },
);

// Consultar reglas de puntos actuales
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

// Modificar reglas de puntos (bloqueado si hay un desafío activo)
router.put(
  "/points-config",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const hayDesafioActivo = await Challenge.countDocuments({
        status: "active",
      });
      if (hayDesafioActivo > 0) {
        return res.status(400).json({
          error:
            "Hay un desafío activo: no se pueden modificar las reglas de puntos hasta que finalice.",
        });
      }

      const actuales = await obtenerReglasPuntos();
      const campos = [
        "onTimeRenewal",
        "googleReview",
        "igStory",
        "classBooking",
        "communityPost",
      ];

      const nuevasReglas = { ...actuales };
      campos.forEach((campo) => {
        if (req.body[campo] !== undefined && req.body[campo] !== "") {
          const val = Number(req.body[campo]);
          if (!Number.isNaN(val) && val >= 0) {
            nuevasReglas[campo] = val;
          }
        }
      });

      const config = await SiteConfig.findOneAndUpdate(
        { key: "main" },
        { $set: { pointsConfig: nuevasReglas } },
        { new: true, upsert: true },
      );

      res.json({
        ok: true,
        pointsConfig: config.pointsConfig,
        config,
      });
    } catch (error) {
      res
        .status(500)
        .json({ error: "No se pudieron guardar las reglas de puntos." });
    }
  },
);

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

    const { clientId, productId, mode } = req.body;
    const [client, product] = await Promise.all([
      User.findById(clientId),
      Product.findById(productId),
    ]);

    if (!client || !product) {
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
      const saldoCanjeable =
        client.points?.redeemable ?? client.points?.monthly ?? 0;
      if (saldoCanjeable < product.redeemCostPoints) {
        return res.status(400).json({
          error: "El socio no tiene puntos canjeables suficientes.",
        });
      }

      client.points.redeemable = saldoCanjeable - product.redeemCostPoints;
      await client.save();

      const tx = await Transaction.create({
        type: "point_redeem",
        client: client._id,
        staff: req.user._id,
        product: product._id,
        description: `Canje: ${product.name}`,
        amountARS: 0,
        pointsDelta: -product.redeemCostPoints,
      });

      return res.status(201).json({ ok: true, transaction: tx });
    }

    sumarPuntosGlobales(client, product.pointsAwarded);
    await client.save();

    const tx = await Transaction.create({
      type: "product_sale",
      client: client._id,
      staff: req.user._id,
      product: product._id,
      description: `Compra: ${product.name}`,
      amountARS: product.price,
      pointsDelta: product.pointsAwarded,
    });

    res.status(201).json({ ok: true, transaction: tx });
  } catch (error) {
    res.status(500).json({ error: "Error al registrar la operación." });
  }
});

router.get(
  "/finance-summary",
  protect,
  authorizeRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const ahora = new Date();
      const inicioHoy = new Date(
        ahora.getFullYear(),
        ahora.getMonth(),
        ahora.getDate(),
      );
      const inicioSemana = new Date(ahora);
      inicioSemana.setDate(ahora.getDate() - 7);

      const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
      const inicioAnio = new Date(ahora.getFullYear(), 0, 1);

      const txsAnio = await Transaction.find({
        createdAt: { $gte: inicioAnio },
      })
        .populate("client", "name email")
        .populate("staff", "name")
        .populate("product", "name")
        .sort({ createdAt: -1 });

      const calcularTotales = (lista) => {
        let cuotasARS = 0;
        let productosARS = 0;
        let cuotasCount = 0;
        let productosCount = 0;
        let canjesCount = 0;

        lista.forEach((t) => {
          if (t.type === "membership") {
            cuotasARS += t.amountARS || 0;
            cuotasCount += 1;
          } else if (t.type === "product_sale") {
            productosARS += t.amountARS || 0;
            productosCount += 1;
          } else if (t.type === "point_redeem") {
            canjesCount += 1;
          }
        });

        return {
          cuotasARS,
          productosARS,
          totalARS: cuotasARS + productosARS,
          cuotasCount,
          productosCount,
          canjesCount,
        };
      };

      const hoy = calcularTotales(
        txsAnio.filter((t) => t.createdAt >= inicioHoy),
      );
      const semana = calcularTotales(
        txsAnio.filter((t) => t.createdAt >= inicioSemana),
      );
      const mes = calcularTotales(
        txsAnio.filter((t) => t.createdAt >= inicioMes),
      );
      const anio = calcularTotales(txsAnio);

      res.json({
        ok: true,
        summary: { hoy, semana, mes, anio },
        recentTransactions: txsAnio.slice(0, 35),
      });
    } catch (error) {
      res
        .status(500)
        .json({ error: "Error al calcular el historial financiero." });
    }
  },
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
// 5. DESAFÍOS (SEMANAL, MENSUAL, ANUAL) E HISTORIAL DE GANADORES
// =========================================================
router.get("/challenges", protect, async (req, res) => {
  try {
    const activeChallenges = await Challenge.find({ status: "active" }).sort({
      createdAt: -1,
    });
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
      const { title, description, period, prize, endDate } = req.body;
      if (!title || !period || !prize || !endDate) {
        return res.status(400).json({
          error: "Completá título, período, premio y fecha de cierre.",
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

      const challenge = await Challenge.create({
        title,
        description: description || "",
        period,
        prize,
        endDate: new Date(endDate),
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

      const campoPuntos = `points.${challenge.period}`;
      const lider = await User.findOne({ role: "client" }).sort({
        [campoPuntos]: -1,
        "points.total": -1,
      });

      const puntosGanador = lider ? lider.points?.[challenge.period] || 0 : 0;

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
          body: `¡Felicitaciones ${lider.name}! Saliste #1 con ${puntosGanador} puntos y ganaste: ${challenge.prize}. Pasá por recepción a retirarlo.`,
          allowReply: false,
        });
      }

      await User.updateMany({ role: "client" }, { $set: { [campoPuntos]: 0 } });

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
      const [allChats, allPosts] = await Promise.all([
        Message.find({ targetRole: "direct" })
          .populate("sender", "name role email")
          .populate("recipients", "name role email")
          .sort({ createdAt: -1 })
          .limit(300),
        Post.find()
          .populate("author", "name role email")
          .sort({ createdAt: -1 })
          .limit(150),
      ]);
      res.json({ ok: true, allChats, allPosts });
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

module.exports = router;
