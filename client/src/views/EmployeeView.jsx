import { useState } from "react";
import {
  Search,
  UserCheck,
  MessageCircle,
  MessageSquare,
  Users,
  Check,
  X,
  CreditCard,
  ShoppingBag,
  Star,
  Camera,
  KeyRound,
  Calendar,
  ThumbsUp,
  Send,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Menu,
} from "lucide-react";
import StaffChatPanel from "../components/StaffChatPanel";
import ConfirmModal from "../components/ConfirmModal";
import { clasificarEstadoCliente } from "./AdminView";
import api from "../services/api";

const PLANES_DEFAULT = [
  { name: "Pase Libre Mensual", priceNum: 45000 },
  { name: "3 Veces por Semana", priceNum: 38000 },
  { name: "Quincena", priceNum: 37000 },
  { name: "Gym + Artes Marciales", priceNum: 80000 },
  { name: "Promo 3 Meses", priceNum: 120000 },
  { name: "Promo 6 Meses", priceNum: 280000 },
  { name: "Promo Anual", priceNum: 420000 },
];

export default function EmployeeView({
  user,
  siteConfig,
  classes = [],
  staffUsers = [],
  products = [],
  posts = [],
  staffChatMessages = [],
  clientMessages = [],
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [tab, setTab] = useState("mostrador");
  const [menuMovil, setMenuMovil] = useState(false);

  // Buscador unificado (Nombre, Apellido o DNI)
  const [busqueda, setBusqueda] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");

  // Calculadora de cuota con descuento (%)
  const [planSeleccionado, setPlanSeleccionado] = useState("");
  const [entregaAhora, setEntregaAhora] = useState("");
  const [descuentoPct, setDescuentoPct] = useState("0");

  // Producto seleccionado dentro de la ficha del socio
  const [selectedProductId, setSelectedProductId] = useState("");

  // Respuestas a consultas de socios
  const [replyTexts, setReplyTexts] = useState({});

  // Modal de confirmación elegante para rechazar solicitud
  const [rechazarTarget, setRechazarTarget] = useState(null);

  const planesDisponibles =
    Array.isArray(siteConfig?.plans) && siteConfig.plans.length > 0
      ? siteConfig.plans.map((p) => ({
          name: p.name,
          priceNum: Number(String(p.price).replace(/\D/g, "")) || 45000,
        }))
      : PLANES_DEFAULT;

  const pendientes = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus === "pending",
  );
  const socios = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus !== "pending",
  );

  const termino = busqueda.trim().toLowerCase();
  const sociosCoincidentes = termino
    ? socios.filter(
        (s) =>
          s.name.toLowerCase().includes(termino) ||
          (s.dni && s.dni.toLowerCase().includes(termino)),
      )
    : socios.slice(0, 12);

  const socioActivo = socios.find((s) => s._id === selectedClientId) || null;

  const calcularNetoConDescuento = (socio, planNombre, pctValor) => {
    const infoPlan =
      planesDisponibles.find((p) => p.name === planNombre) ||
      planesDisponibles[0];
    const deudaPrevia = socio.membership?.balanceDue || 0;
    const saldoFavor = socio.membership?.creditBalance || 0;
    const baseCobro = deudaPrevia > 0 ? deudaPrevia : infoPlan.priceNum;

    const pct = Math.min(100, Math.max(0, Number(pctValor) || 0));
    const montoDescuento = Math.round((baseCobro * pct) / 100);
    const baseConDescuento = Math.max(0, baseCobro - montoDescuento);
    const neto = Math.max(0, baseConDescuento - saldoFavor);

    return {
      infoPlan,
      baseCobro,
      pct,
      montoDescuento,
      neto,
    };
  };

  const abrirFichaSocio = (socio) => {
    setSelectedClientId(socio._id);
    const planActual = socio.membership?.plan || planesDisponibles[0].name;
    setPlanSeleccionado(planActual);
    setDescuentoPct("0");

    const { neto } = calcularNetoConDescuento(socio, planActual, 0);
    setEntregaAhora(String(neto));

    if (products.length > 0 && !selectedProductId) {
      setSelectedProductId(products[0]._id);
    }
  };

  const cambiarPlanEnFicha = (nuevoPlanNombre) => {
    setPlanSeleccionado(nuevoPlanNombre);
    if (!socioActivo) return;
    const { neto } = calcularNetoConDescuento(
      socioActivo,
      nuevoPlanNombre,
      descuentoPct,
    );
    setEntregaAhora(String(neto));
  };

  const cambiarDescuentoEnFicha = (nuevoPctStr) => {
    setDescuentoPct(nuevoPctStr);
    if (!socioActivo) return;
    const { neto } = calcularNetoConDescuento(
      socioActivo,
      planSeleccionado,
      nuevoPctStr,
    );
    setEntregaAhora(String(neto));
  };

  const calcularEstadoPago = () => {
    if (!socioActivo) return null;
    const { infoPlan, pct, montoDescuento, neto } = calcularNetoConDescuento(
      socioActivo,
      planSeleccionado,
      descuentoPct,
    );
    const montoIngresado = Number(entregaAhora) || 0;
    const tagDesc =
      pct > 0
        ? ` (Desc. ${pct}% = -$${montoDescuento.toLocaleString("es-AR")})`
        : "";

    if (montoIngresado === neto) {
      return {
        tipo: "exacto",
        netoRequerido: neto,
        precioPlan: infoPlan.priceNum,
        pct,
        texto: `Paga el total exacto${tagDesc} · ¡Muchas gracias, cuota al día!`,
      };
    }
    if (montoIngresado < neto) {
      const falta = neto - montoIngresado;
      return {
        tipo: "parcial",
        netoRequerido: neto,
        precioPlan: infoPlan.priceNum,
        pct,
        falta,
        texto: `Entrega parcial${tagDesc} · Le queda un saldo pendiente de $${falta.toLocaleString("es-AR")}`,
      };
    }
    const aFavor = montoIngresado - neto;
    return {
      tipo: "favor",
      netoRequerido: neto,
      precioPlan: infoPlan.priceNum,
      pct,
      aFavor,
      texto: `Paga de más${tagDesc} · Queda con saldo a favor de $${aFavor.toLocaleString("es-AR")}`,
    };
  };

  const calc = calcularEstadoPago();

  const clasesDelSocio = socioActivo
    ? classes.filter((cls) => {
        const enGeneral = (cls.bookedUsers || []).some(
          (u) => (u._id || u) === socioActivo._id,
        );
        const enFechas = (cls.dateBookings || []).some(
          (b) => (b.user?._id || b.user) === socioActivo._id,
        );
        return enGeneral || enFechas;
      })
    : [];

  const handleAprobar = async (socio, cobrar) => {
    try {
      await api.post(`/ops/clients/${socio._id}/approve`, {
        activateMembership: cobrar,
        amountARS: 45000,
      });
      notificar(
        cobrar
          ? `¡${socio.name} aprobado con cuota al día y +100 pts!`
          : `Acceso aprobado para ${socio.name}`,
      );
      onRefresh();
    } catch {
      notificar("No se pudo aprobar la solicitud");
    }
  };

  const confirmarRechazo = async () => {
    if (!rechazarTarget) return;
    const socio = rechazarTarget;
    setRechazarTarget(null);
    try {
      await api.delete(`/ops/clients/${socio._id}/reject`);
      notificar("Solicitud rechazada");
      onRefresh();
    } catch {
      notificar("Error al rechazar");
    }
  };

  const handleConfirmarPago = async () => {
    if (!socioActivo || !calc) return;
    try {
      const { data } = await api.post(`/ops/clients/${socioActivo._id}/renew`, {
        plan: planSeleccionado,
        planPrice: calc.precioPlan,
        discountPercent: calc.pct,
        amountARS: Number(entregaAhora) || 0,
      });

      const tagDesc = calc.pct > 0 ? ` (Desc. ${calc.pct}%)` : "";

      if (data.isPartial) {
        notificar(
          `Entrega registrada${tagDesc}. Saldo pendiente: $${data.balanceDue.toLocaleString("es-AR")}`,
        );
      } else if (data.creditBalance > 0) {
        notificar(
          `¡Cuota al día${tagDesc}! Saldo a favor: $${data.creditBalance.toLocaleString("es-AR")}`,
        );
      } else {
        notificar(
          data.onTime
            ? `¡Pago total al día de ${socioActivo.name}${tagDesc}! (+${data.pointsAwarded ?? 100} pts)`
            : `Pago total registrado para ${socioActivo.name}${tagDesc}`,
        );
      }
      setDescuentoPct("0");
      await onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al registrar el pago");
    }
  };

  const handleSumarTolerancia = async () => {
    if (!socioActivo) return;
    try {
      const { data } = await api.post(
        `/ops/clients/${socioActivo._id}/grace-class`,
      );
      notificar(`+1 Tolerancia registrada (${data.graceClassesUsed}/3 clases)`);
      onRefresh();
    } catch {
      notificar("Error al registrar tolerancia");
    }
  };

  const handleBlanquearDni = async () => {
    if (!socioActivo) return;
    try {
      await api.post(`/ops/clients/${socioActivo._id}/reset-password-dni`);
      notificar(`Contraseña restablecida al DNI (${socioActivo.dni})`);
    } catch {
      notificar("No se pudo blanquear la clave");
    }
  };

  const handlePromo = async (promoType) => {
    if (!socioActivo) return;
    try {
      const { data } = await api.post(`/ops/clients/${socioActivo._id}/promo`, {
        promoType,
      });
      notificar(
        `¡+${data.pointsAwarded} pts acreditados a ${socioActivo.name}!`,
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo acreditar el bono");
    }
  };

  const handleProductoEnFicha = async (mode) => {
    const prodId = selectedProductId || products[0]?._id;
    if (!socioActivo || !prodId) return;
    try {
      await api.post("/ops/transactions", {
        clientId: socioActivo._id,
        productId: prodId,
        mode,
      });
      notificar(
        mode === "redeem"
          ? `¡Canje registrado para ${socioActivo.name}!`
          : `¡Compra y puntos acreditados a ${socioActivo.name}!`,
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al registrar operación");
    }
  };

  const consultasSocios = clientMessages.filter(
    (m) => m.sender?.role === "client",
  );

  const handleResponderConsulta = async (msgId) => {
    const texto = replyTexts[msgId];
    if (!texto || !texto.trim()) return;
    try {
      await api.post(`/community/messages/${msgId}/reply`, { body: texto });
      setReplyTexts((prev) => ({ ...prev, [msgId]: "" }));
      notificar("Respuesta enviada al socio");
      onRefresh();
    } catch {
      notificar("No se pudo enviar la respuesta");
    }
  };

  const handleClap = async (postId) => {
    try {
      await api.put(`/community/posts/${postId}/clap`);
      onRefresh();
    } catch {
      notificar("Error al apoyar publicación");
    }
  };

  const TABS_RECEPCION = [
    { id: "mostrador", label: "Mostrador y Socios", icon: UserCheck },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
    {
      id: "consultas",
      label:
        consultasSocios.length > 0
          ? `Consultas Socios (${consultasSocios.length})`
          : "Consultas Socios",
      icon: MessageSquare,
    },
    { id: "comunidad", label: "Comunidad", icon: Users },
  ];

  return (
    <div className="space-y-5">
      <ConfirmModal
        open={Boolean(rechazarTarget)}
        title="Rechazar solicitud de ingreso"
        message={`¿Querés rechazar y eliminar la solicitud de ${rechazarTarget?.name}?`}
        confirmText="Rechazar solicitud"
        variant="danger"
        onConfirm={confirmarRechazo}
        onCancel={() => setRechazarTarget(null)}
      />

      {/* Cabecera */}
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase text-lime-400">
            Recepción y Atención · CG Center Gym
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
            Hola {user.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setMenuMovil(!menuMovil)}
          className="sm:hidden bg-lime-400 text-zinc-950 font-black text-xs px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
        >
          {menuMovil ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>Menú</span>
        </button>
      </div>

      {/* Navegación móvil desplegable */}
      {menuMovil && (
        <div className="sm:hidden bg-zinc-900 border border-lime-400/40 rounded-2xl p-2 space-y-1.5">
          {TABS_RECEPCION.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setMenuMovil(false);
                }}
                className={`w-full flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-bold cursor-pointer ${
                  tab === t.id
                    ? "bg-lime-400 text-zinc-950"
                    : "text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Pestañas horizontales en escritorio */}
      <div className="hidden sm:grid sm:grid-cols-4 gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_RECEPCION.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                tab === t.id
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =========================================================
          PESTAÑA 1: MOSTRADOR Y SOCIOS (UNIFICADO)
         ========================================================= */}
      {tab === "mostrador" && (
        <div className="space-y-5">
          {pendientes.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-400/50 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-amber-300">
                Solicitudes de nuevos socios pendientes ({pendientes.length})
              </div>
              {pendientes.map((sol) => (
                <div
                  key={sol._id}
                  className="bg-zinc-950/90 border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <strong className="text-white text-sm">{sol.name}</strong> ·
                    DNI: <strong className="text-amber-300">{sol.dni}</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAprobar(sol, true)}
                      className="bg-lime-400 text-zinc-950 font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Aprobar + Cobrar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAprobar(sol, false)}
                      className="bg-zinc-800 text-white px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Solo Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => setRechazarTarget(sol)}
                      className="p-1.5 text-zinc-400 hover:text-red-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Buscador por Nombre, Apellido o DNI */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-lime-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscá por Apellido, Nombre o DNI (ej: Aguilar, Marcelo, 4035...)"
                className="w-full bg-zinc-950 border border-zinc-700 focus:border-lime-400 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {sociosCoincidentes.map((s) => {
                const est = clasificarEstadoCliente(s);
                const seleccionada = s._id === socioActivo?._id;
                return (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => abrirFichaSocio(s)}
                    className={`text-left p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                      seleccionada
                        ? "bg-lime-400/15 border-lime-400"
                        : "bg-zinc-950/90 border-zinc-800 hover:border-zinc-600"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white text-xs truncate">
                        {s.name}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        DNI: {s.dni || "S/D"} · {s.points?.redeemable ?? 0} pts
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        est.badge === "green"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : est.badge === "amber"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-red-500/20 text-red-300"
                      }`}
                    >
                      {est.badge === "green"
                        ? "Al día"
                        : est.badge === "amber"
                          ? "Atención"
                          : "Vencido"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* FICHA ÚNICA COMPLETA DEL SOCIO SELECCIONADO */}
          {socioActivo && calc && (
            <div className="bg-zinc-900 border-2 border-lime-400/60 rounded-3xl p-5 space-y-5 shadow-xl">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black text-white">
                      {socioActivo.name}
                    </h3>
                    {(() => {
                      const est = clasificarEstadoCliente(socioActivo);
                      return (
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            est.badge === "green"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : est.badge === "amber"
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : "bg-red-500/20 text-red-300 border border-red-500/30"
                          }`}
                        >
                          {est.label}
                        </span>
                      );
                    })()}
                    {(socioActivo.membership?.creditBalance || 0) > 0 && (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                        Saldo a favor: $
                        {socioActivo.membership.creditBalance.toLocaleString(
                          "es-AR",
                        )}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-zinc-300 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      DNI: <strong>{socioActivo.dni || "Sin DNI"}</strong>
                    </span>
                    <span>
                      Plan:{" "}
                      <strong className="text-lime-400">
                        {socioActivo.membership?.plan || "Pase Libre Mensual"}
                      </strong>
                    </span>
                    <span>
                      Vence:{" "}
                      <strong>
                        {socioActivo.membership?.dueDate
                          ? new Date(
                              socioActivo.membership.dueDate,
                            ).toLocaleDateString("es-AR")
                          : "Sin fecha"}
                      </strong>
                    </span>
                    <span>
                      Puntos canjeables:{" "}
                      <strong className="text-lime-400">
                        {socioActivo.points?.redeemable ?? 0} pts
                      </strong>{" "}
                      (Anual: {socioActivo.points?.annual || 0})
                    </span>
                  </div>

                  <div className="pt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-zinc-400 inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-lime-400" /> Clases
                      anotadas:
                    </span>
                    {clasesDelSocio.length === 0 ? (
                      <span className="text-zinc-500">Ninguna reserva</span>
                    ) : (
                      clasesDelSocio.map((c) => (
                        <span
                          key={c._id}
                          className="bg-zinc-950 border border-zinc-800 px-2.5 py-0.5 rounded-full text-[11px] text-zinc-200"
                        >
                          {c.title} ({c.dayOfWeek} {c.startTime} hs)
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedClientId("")}
                  className="text-xs bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-xl cursor-pointer"
                >
                  Cerrar ficha
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
                  <div className="font-bold text-white text-sm flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-lime-400" /> Cobro de
                    Cuota (Calculadora Inteligente)
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">
                        Plan del Socio (Precio Automático)
                      </label>
                      <select
                        value={planSeleccionado}
                        onChange={(e) => cambiarPlanEnFicha(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white font-semibold outline-none"
                      >
                        {planesDisponibles.map((p) => (
                          <option key={p.name} value={p.name}>
                            {p.name} (${p.priceNum.toLocaleString("es-AR")})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Entrega Ahora ($)
                        </label>
                        <input
                          type="number"
                          value={entregaAhora}
                          onChange={(e) => setEntregaAhora(e.target.value)}
                          className="w-full bg-zinc-900 border border-lime-400/50 rounded-xl px-3 py-2 text-sm font-black text-lime-400 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Descuento
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={descuentoPct}
                            onChange={(e) =>
                              cambiarDescuentoEnFicha(e.target.value)
                            }
                            placeholder="0"
                            className="w-full bg-zinc-900 border border-sky-400/50 rounded-xl pl-3 pr-8 py-2 text-sm font-black text-sky-400 outline-none"
                          />
                          <span className="absolute right-3 top-2 text-sm font-black text-zinc-400 pointer-events-none">
                            %
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl p-2.5 text-xs font-bold flex items-center gap-2 ${
                      calc.tipo === "exacto"
                        ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-300"
                        : calc.tipo === "parcial"
                          ? "bg-amber-500/15 border border-amber-500/40 text-amber-300"
                          : "bg-sky-500/15 border border-sky-500/40 text-sky-300"
                    }`}
                  >
                    {calc.tipo === "exacto" ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{calc.texto}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleConfirmarPago}
                      className="flex-1 bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs py-2.5 px-4 rounded-xl cursor-pointer"
                    >
                      Confirmar Cobro ($
                      {(Number(entregaAhora) || 0).toLocaleString("es-AR")})
                    </button>

                    <button
                      type="button"
                      onClick={handleSumarTolerancia}
                      className="bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-amber-300 font-bold text-xs py-2.5 px-3 rounded-xl cursor-pointer"
                    >
                      +1 Tolerancia (
                      {socioActivo.membership?.graceClassesUsed || 0}/3)
                    </button>
                  </div>
                </div>

                <div className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
                  <div className="font-bold text-white text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-lime-400" /> Sumar Puntos,
                    Bonos y Cantina
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handlePromo("ig_story")}
                      className="bg-zinc-900 hover:bg-zinc-800 border border-pink-500/40 text-pink-300 font-bold text-xs py-2.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Historia IG (+10 pts)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePromo("google_review")}
                      className="bg-zinc-900 hover:bg-zinc-800 border border-amber-400/40 text-amber-300 font-bold text-xs py-2.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" /> Reseña Google (+50 pts)
                    </button>
                  </div>

                  <div className="pt-2 border-t border-zinc-800 space-y-2">
                    <label className="block text-[11px] text-zinc-400 flex items-center gap-1">
                      <ShoppingBag className="w-3.5 h-3.5 text-lime-400" />{" "}
                      Agregar Compra o Canje de Producto a {socioActivo.name}:
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={selectedProductId || products[0]?._id || ""}
                        onChange={(e) => setSelectedProductId(e.target.value)}
                        className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white outline-none"
                      >
                        {products.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name} (${p.price.toLocaleString("es-AR")} · +
                            {p.pointsAwarded} pts
                            {p.isRedeemable
                              ? ` · Canje: ${p.redeemCostPoints} pts`
                              : ""}
                            )
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleProductoEnFicha("buy")}
                        className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-3.5 py-2 rounded-xl cursor-pointer shrink-0"
                      >
                        Cobrar (+pts)
                      </button>

                      <button
                        type="button"
                        onClick={() => handleProductoEnFicha("redeem")}
                        className="bg-zinc-800 hover:bg-zinc-700 text-amber-300 font-bold text-xs px-3 py-2 rounded-xl cursor-pointer shrink-0"
                      >
                        Canjear pts
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-zinc-800 flex items-center justify-between text-xs">
                    <span className="text-zinc-500">¿Olvidó su clave?</span>
                    <button
                      type="button"
                      onClick={handleBlanquearDni}
                      className="inline-flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-sky-400" />{" "}
                      Blanquear clave a DNI
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 2: CHAT CG CENTER (1 A 1 PRIVADO)
         ========================================================= */}
      {tab === "chat" && (
        <StaffChatPanel
          user={user}
          staffList={staffUsers}
          messages={staffChatMessages}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}

      {/* =========================================================
          PESTAÑA 3: CONSULTAS DE SOCIOS
         ========================================================= */}
      {tab === "consultas" && (
        <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="font-bold text-white text-base">
              Consultas de Socios
            </h3>
            <p className="text-xs text-zinc-400">
              Mensajes enviados por los socios desde su panel.
            </p>
          </div>

          {consultasSocios.length === 0 ? (
            <div className="text-xs text-zinc-500 py-6 text-center">
              No hay consultas de socios pendientes en este momento.
            </div>
          ) : (
            <div className="space-y-3">
              {consultasSocios.map((m) => (
                <div
                  key={m._id}
                  className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-lime-400">
                      {m.sender?.name}{" "}
                      {m.sender?.dni ? `(DNI: ${m.sender.dni})` : ""}
                    </span>
                    <span className="text-zinc-500">
                      {new Date(m.createdAt).toLocaleTimeString("es-AR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      hs
                    </span>
                  </div>

                  <p className="text-sm text-zinc-100">{m.body}</p>

                  {m.replies?.map((rep, idx) => (
                    <div
                      key={idx}
                      className="pl-3 border-l-2 border-sky-400 text-xs text-zinc-300"
                    >
                      <strong className="text-sky-400">
                        {rep.sender?.name || "Recepción"}:
                      </strong>{" "}
                      {rep.body}
                    </div>
                  ))}

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyTexts[m._id] || ""}
                      onChange={(e) =>
                        setReplyTexts((prev) => ({
                          ...prev,
                          [m._id]: e.target.value,
                        }))
                      }
                      placeholder="Responder al socio..."
                      className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleResponderConsulta(m._id)}
                      className="bg-sky-400 hover:bg-sky-300 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> Responder
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 4: COMUNIDAD (VER Y APOYAR PUBLICACIONES)
         ========================================================= */}
      {tab === "comunidad" && (
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-300">
            Muro de la comunidad CG Center Gym. Podés apoyar las fotos y logros
            de los socios.
          </div>

          {posts.length === 0 ? (
            <div className="text-xs text-zinc-500 text-center py-6">
              No hay publicaciones activas en este momento.
            </div>
          ) : (
            posts.map((p) => (
              <div
                key={p._id}
                className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-white">
                    {p.author?.name}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {new Date(p.createdAt).toLocaleTimeString("es-AR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    hs
                  </span>
                </div>
                <p className="text-sm text-zinc-200">{p.content}</p>
                {p.image?.url && (
                  <img
                    src={p.image.url}
                    alt="Post"
                    className="w-full max-h-72 object-contain rounded-xl border border-zinc-800 bg-zinc-950"
                  />
                )}
                <button
                  type="button"
                  onClick={() => handleClap(p._id)}
                  className="inline-flex items-center gap-1.5 text-xs bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl hover:text-lime-400 cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5" /> Apoyar (
                  {p.claps?.length || 0})
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
