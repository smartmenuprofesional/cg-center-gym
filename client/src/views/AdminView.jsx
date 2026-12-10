import { useState, useEffect } from "react";
import {
  Users,
  MessageCircle,
  UserCheck,
  Calendar,
  Megaphone,
  DollarSign,
  Trophy,
  ThumbsUp,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Search,
  KeyRound,
  Save,
  Award,
  MessageSquare,
  Menu,
  Camera,
  Star,
  ShoppingBag,
  Sparkles,
  Lock,
  Unlock,
} from "lucide-react";
import StaffChatPanel from "../components/StaffChatPanel";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import ConfirmModal from "../components/ConfirmModal";
import api from "../services/api";

const DIAS_SEMANA = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

// Verifica si el socio está verdaderamente al día (fecha vigente >= hoy y sin deuda)
export const esSocioAlDiaParaPuntos = (u) => {
  const due = u.membership?.dueDate ? new Date(u.membership.dueDate) : null;
  if (!due) return false;
  const hoyInicio = new Date();
  hoyInicio.setHours(0, 0, 0, 0);
  const balanceDue = u.membership?.balanceDue || 0;
  return due >= hoyInicio && balanceDue === 0;
};

export const clasificarEstadoCliente = (u) => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const due = u.membership?.dueDate ? new Date(u.membership.dueDate) : null;
  const balanceDue = u.membership?.balanceDue || 0;

  if (balanceDue > 0) {
    return {
      estado: "parcial",
      label: `Saldo pendiente: $${balanceDue.toLocaleString("es-AR")}`,
      badge: "amber",
    };
  }

  if (!due) {
    return {
      estado: "vencido",
      label: "Vencido (Sin fecha)",
      badge: "red",
    };
  }

  const dueDia = new Date(due);
  dueDia.setHours(0, 0, 0, 0);
  const diffDias = Math.round((dueDia - hoy) / (1000 * 60 * 60 * 24));

  if (diffDias < 0) {
    const usadas = u.membership?.graceClassesUsed || 0;
    return {
      estado: "vencido",
      label: `Vencido (${usadas}/3 tolerancia)`,
      badge: "red",
    };
  }
  if (diffDias === 0) {
    return { estado: "vence_hoy", label: "Vence hoy", badge: "amber" };
  }
  if (diffDias <= 5) {
    return {
      estado: "por_vencer",
      label: `Vence en ${diffDias} día${diffDias > 1 ? "s" : ""}`,
      badge: "amber",
    };
  }
  return { estado: "al_dia", label: "Al día", badge: "green" };
};

export default function AdminView({
  user,
  siteConfig,
  classes = [],
  staffUsers = [],
  products = [],
  transactions = [],
  posts = [],
  staffChatMessages = [],
  feedbackList = [],
  challengesData = {},
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [tab, setTab] = useState("personal");
  const [menuMovil, setMenuMovil] = useState(false);

  // Confirmaciones profesionales
  const [confirmState, setConfirmState] = useState(null);

  // 1. Alta rápida de empleado
  const [newStaff, setNewStaff] = useState({
    name: "",
    email: "",
    password: "",
    role: "employee",
  });

  // 2. Filtros y buscador de clientes + ficha rápida de gestión, descuento y puntos
  const [clientFilter, setClientFilter] = useState("todos");
  const [clientSearch, setClientSearch] = useState("");
  const [cuotaBaseARS, setCuotaBaseARS] = useState(45000);
  const [descuentoAdminPct, setDescuentoAdminPct] = useState("0");
  const [managedClientId, setManagedClientId] = useState("");
  const [selectedProdForClient, setSelectedProdForClient] = useState("");

  // 3. Nueva clase grupal y edición de clases existentes
  const [newClass, setNewClass] = useState({
    title: "",
    dayOfWeek: "Lunes",
    startTime: "18:00",
    maxCapacity: 20,
    trainerId: "",
    price: "",
    recurrenceType: "annual",
    startDate: "",
    endDate: "",
  });
  const [editingClassId, setEditingClassId] = useState("");
  const [editClassForm, setEditClassForm] = useState({
    title: "",
    dayOfWeek: "Lunes",
    startTime: "18:00",
    maxCapacity: 20,
    trainerId: "",
    price: "",
    recurrenceType: "annual",
    startDate: "",
  });

  // 4. Nuevo cartel / evento público (ilimitados con fecha y hora)
  const [newNotice, setNewNotice] = useState({
    type: "sky",
    badge: "",
    title: "",
    subtitle: "",
    price: "",
    eventDate: "",
    eventTime: "",
  });

  // 5. Productos (crear y editar) + Configuración global de puntos
  const [newProd, setNewProd] = useState({
    name: "",
    price: "",
    pointsAwarded: "10",
    isRedeemable: false,
    redeemCostPoints: "0",
  });
  const [editingProdId, setEditingProdId] = useState("");
  const [editProdForm, setEditProdForm] = useState({
    name: "",
    price: "",
    pointsAwarded: "0",
    isRedeemable: false,
    redeemCostPoints: "0",
  });

  const [pointsForm, setPointsForm] = useState({
    onTimeRenewal: 100,
    googleReview: 50,
    igStory: 10,
    classBooking: 15,
    communityPost: 20,
  });

  // 6. Desafíos
  const [newChallenge, setNewChallenge] = useState({
    title: "",
    period: "monthly",
    prize: "",
    endDate: "",
  });

  useEffect(() => {
    if (siteConfig?.pointsConfig) {
      setPointsForm({
        onTimeRenewal: siteConfig.pointsConfig.onTimeRenewal ?? 100,
        googleReview: siteConfig.pointsConfig.googleReview ?? 50,
        igStory: siteConfig.pointsConfig.igStory ?? 10,
        classBooking: siteConfig.pointsConfig.classBooking ?? 15,
        communityPost: siteConfig.pointsConfig.communityPost ?? 20,
      });
    }
  }, [siteConfig]);

  const activeChallenges = challengesData?.activeChallenges || [];
  const hayDesafioActivo = activeChallenges.length > 0;

  // Totales de caja
  const hoyStr = new Date().toDateString();
  const hace7Dias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const inicioMes = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1,
  );
  const inicioAnio = new Date(new Date().getFullYear(), 0, 1);

  const sumarCaja = (desdeFn, tipo = null) =>
    transactions
      .filter(
        (t) =>
          desdeFn(new Date(t.createdAt)) &&
          (!tipo || t.type === tipo) &&
          (t.amountARS || 0) > 0,
      )
      .reduce((acc, t) => acc + (t.amountARS || 0), 0);

  const cajaDiaria = sumarCaja((d) => d.toDateString() === hoyStr);
  const cajaDiariaCuotas = sumarCaja(
    (d) => d.toDateString() === hoyStr,
    "membership",
  );
  const cajaDiariaProd = sumarCaja(
    (d) => d.toDateString() === hoyStr,
    "product_sale",
  );
  const cajaSemanal = sumarCaja((d) => d >= hace7Dias);
  const cajaMensual = sumarCaja((d) => d >= inicioMes);
  const cajaAnual = sumarCaja((d) => d >= inicioAnio);

  // =========================================================
  // HANDLERS
  // =========================================================
  const handleCrearStaff = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/staff", newStaff);
      setNewStaff({ name: "", email: "", password: "", role: "employee" });
      notificar("Integrante del equipo creado");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al crear integrante");
    }
  };

  const handleEliminarStaff = (emp) => {
    setConfirmState({
      title: "Dar de baja integrante",
      message: `¿Querés quitar del equipo a ${emp.name}? Ya no aparecerá en los chats ni podrá ingresar.`,
      confirmText: "Dar de baja",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/staff/${emp._id}`);
          notificar("Integrante dado de baja");
          onRefresh();
        } catch {
          notificar("No se pudo eliminar");
        }
      },
    });
  };

  const handleAprobarCliente = async (cliente, activarCuota) => {
    try {
      await api.post(`/ops/clients/${cliente._id}/approve`, {
        activateMembership: activarCuota,
        amountARS: Number(cuotaBaseARS) || 45000,
      });
      notificar(
        activarCuota
          ? `¡${cliente.name} aprobado con cuota activa!`
          : `Acceso aprobado para ${cliente.name}`,
      );
      onRefresh();
    } catch {
      notificar("Error al aprobar solicitud");
    }
  };

  const handleRechazarCliente = (cliente) => {
    setConfirmState({
      title: "Rechazar solicitud",
      message: `¿Querés rechazar y eliminar la solicitud de ingreso de ${cliente.name}?`,
      confirmText: "Rechazar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/clients/${cliente._id}/reject`);
          notificar("Solicitud rechazada");
          onRefresh();
        } catch {
          notificar("Error al rechazar");
        }
      },
    });
  };

  const handleCobrarCuota = async (cliente) => {
    try {
      const base = Number(cuotaBaseARS) || 45000;
      const deuda = cliente.membership?.balanceDue || 0;
      const totalBase = deuda > 0 ? deuda : base;
      const pct = Math.min(100, Math.max(0, Number(descuentoAdminPct) || 0));
      const montoFinal = Math.max(
        0,
        totalBase - Math.round((totalBase * pct) / 100),
      );

      const { data } = await api.post(`/ops/clients/${cliente._id}/renew`, {
        plan: cliente.membership?.plan || "Pase Libre Mensual",
        planPrice: base,
        discountPercent: pct,
        amountARS: montoFinal,
      });
      const pts = data.pointsAwarded ?? pointsForm.onTimeRenewal;
      const tagDesc = pct > 0 ? ` (Desc. ${pct}%)` : "";
      notificar(
        data.onTime
          ? `¡Cuota al día cobrada a ${cliente.name}${tagDesc}! (+${pts} pts)`
          : `Cuota vencida cobrada a ${cliente.name}${tagDesc} (Sin pts)`,
      );
      onRefresh();
    } catch {
      notificar("No se pudo registrar el cobro");
    }
  };

  const handlePromoCliente = async (cliente, promoType) => {
    try {
      const { data } = await api.post(`/ops/clients/${cliente._id}/promo`, {
        promoType,
      });
      notificar(`¡+${data.pointsAwarded} pts acreditados a ${cliente.name}!`);
      onRefresh();
    } catch {
      notificar("No se pudieron acreditar los puntos");
    }
  };

  const handleProductoCliente = async (cliente, mode) => {
    const prodId = selectedProdForClient || products[0]?._id;
    if (!prodId) return;
    try {
      await api.post("/ops/transactions", {
        clientId: cliente._id,
        productId: prodId,
        mode,
      });
      notificar(
        mode === "redeem"
          ? `¡Canje registrado para ${cliente.name}!`
          : `¡Compra y puntos acreditados a ${cliente.name}!`,
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al registrar producto");
    }
  };

  const handleSumarTolerancia = async (cliente) => {
    try {
      const { data } = await api.post(
        `/ops/clients/${cliente._id}/grace-class`,
      );
      notificar(`Tolerancia registrada (${data.graceClassesUsed}/3 clases)`);
      onRefresh();
    } catch {
      notificar("Error al registrar tolerancia");
    }
  };

  const handleResetDni = async (cliente) => {
    try {
      await api.post(`/ops/clients/${cliente._id}/reset-password-dni`);
      notificar(`Clave restablecida al DNI (${cliente.dni})`);
    } catch {
      notificar("Error al restablecer clave");
    }
  };

  const handleCrearClase = async (e) => {
    e.preventDefault();
    try {
      await api.post("/classes", {
        ...newClass,
        trainer: newClass.trainerId || null,
      });
      setNewClass({
        title: "",
        dayOfWeek: "Lunes",
        startTime: "18:00",
        maxCapacity: 20,
        trainerId: "",
        price: "",
        recurrenceType: "annual",
        startDate: "",
        endDate: "",
      });
      notificar("Clase agregada al calendario");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al crear la clase");
    }
  };

  const abrirEdicionClase = (cls) => {
    setEditingClassId(cls._id);
    setEditClassForm({
      title: cls.title || "",
      dayOfWeek: cls.dayOfWeek || "Lunes",
      startTime: cls.startTime || "18:00",
      maxCapacity: cls.maxCapacity || 20,
      trainerId: cls.trainer?._id || cls.trainer || "",
      price: cls.price || "",
      recurrenceType: cls.recurrenceType || "annual",
      startDate: cls.startDate || "",
    });
  };

  const handleGuardarEdicionClase = async (clsId) => {
    try {
      await api.put(`/classes/${clsId}`, {
        ...editClassForm,
        trainer: editClassForm.trainerId || null,
      });
      setEditingClassId("");
      notificar("Clase actualizada en el calendario");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al actualizar la clase");
    }
  };

  const handleEliminarClase = (cls) => {
    setConfirmState({
      title: "Eliminar clase grupal",
      message: `¿Querés eliminar "${cls.title}" (${cls.dayOfWeek} ${cls.startTime} hs)?`,
      confirmText: "Eliminar clase",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/classes/${cls._id}`);
          notificar("Clase eliminada");
          onRefresh();
        } catch {
          notificar("No se pudo eliminar la clase");
        }
      },
    });
  };

  const handlePublicarCartel = async (e) => {
    e.preventDefault();
    if (!newNotice.title.trim()) return;
    try {
      await api.post("/catalog/public/notices", newNotice);
      setNewNotice({
        type: "sky",
        badge: "",
        title: "",
        subtitle: "",
        price: "",
        eventDate: "",
        eventTime: "",
      });
      notificar("¡Cartel publicado en el inicio público!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al publicar el cartel");
    }
  };

  const handleEliminarCartel = async (noticeId) => {
    try {
      await api.delete(`/catalog/public/notices/${noticeId}`);
      notificar("Cartel eliminado del inicio");
      onRefresh();
    } catch {
      notificar("No se pudo eliminar el cartel");
    }
  };

  const handleCrearProducto = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/products", newProd);
      setNewProd({
        name: "",
        price: "",
        pointsAwarded: "10",
        isRedeemable: false,
        redeemCostPoints: "0",
      });
      notificar("Producto agregado");
      onRefresh();
    } catch {
      notificar("Error al guardar producto");
    }
  };

  const abrirEdicionProducto = (p) => {
    setEditingProdId(p._id);
    setEditProdForm({
      name: p.name,
      price: String(p.price),
      pointsAwarded: String(p.pointsAwarded || 0),
      isRedeemable: Boolean(p.isRedeemable),
      redeemCostPoints: String(p.redeemCostPoints || 0),
    });
  };

  const handleGuardarEdicionProducto = async (prodId) => {
    try {
      await api.put(`/ops/products/${prodId}`, editProdForm);
      setEditingProdId("");
      notificar("Producto actualizado");
      onRefresh();
    } catch {
      notificar("Error al actualizar producto");
    }
  };

  const handleEliminarProducto = async (id) => {
    try {
      await api.delete(`/ops/products/${id}`);
      notificar("Producto eliminado");
      onRefresh();
    } catch {
      notificar("Error al eliminar producto");
    }
  };

  const handleGuardarTablaPuntos = async (e) => {
    e.preventDefault();
    try {
      await api.put("/ops/points-config", pointsForm);
      notificar("Valores de puntos actualizados");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudieron actualizar los puntos",
      );
    }
  };

  const handleCrearDesafio = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/challenges", newChallenge);
      setNewChallenge({ title: "", period: "monthly", prize: "", endDate: "" });
      notificar("¡Desafío iniciado! Los puntos quedan fijos hasta su cierre.");
      onRefresh();
    } catch {
      notificar("Error al iniciar desafío");
    }
  };

  const handleCerrarDesafio = (ch) => {
    setConfirmState({
      title: "Cerrar desafío y coronar ganador",
      message: `¿Cerrar "${ch.title}" ahora y premiar al socio #1 del ranking?`,
      confirmText: "Cerrar y premiar",
      variant: "primary",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          const { data } = await api.post(`/ops/challenges/${ch._id}/finalize`);
          const ganador = data.challenge?.winner;
          notificar(
            ganador && ganador.points > 0
              ? `¡Ganador coronado: ${ganador.name}!`
              : "Desafío cerrado",
          );
          onRefresh();
        } catch {
          notificar("Error al cerrar desafío");
        }
      },
    });
  };

  const empleadosActivos = staffUsers.filter(
    (u) => !["client", "admin", "superadmin"].includes(u.role),
  );
  const profesores = staffUsers.filter((u) => u.role === "trainer");
  const clientesPendientes = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus === "pending",
  );
  const clientesAprobados = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus !== "pending",
  );

  const clientesFiltrados = clientesAprobados.filter((c) => {
    const info = clasificarEstadoCliente(c);
    const coincideFiltro =
      clientFilter === "todos" || info.estado === clientFilter;
    const q = clientSearch.trim().toLowerCase();
    const coincideTexto =
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.dni && c.dni.toLowerCase().includes(q));
    return coincideFiltro && coincideTexto;
  });

  const TABS_ADMIN = [
    { id: "personal", label: "Personal & Turnos", icon: Users },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
    { id: "clientes", label: "Clientes", icon: UserCheck },
    { id: "clases", label: "Clases", icon: Calendar },
    { id: "inicio", label: "Editar Inicio", icon: Megaphone },
    { id: "caja", label: "Caja & Prod.", icon: DollarSign },
    { id: "desafios", label: "Desafíos & Buzón", icon: Trophy },
    { id: "comunidad", label: "Comunidad", icon: ThumbsUp },
  ];

  return (
    <div className="space-y-6">
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmText={confirmState?.confirmText}
        variant={confirmState?.variant}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />

      {/* Cabecera */}
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase text-lime-400">
            Administración Oficial
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
            Panel Central · CG Center Gym
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setMenuMovil(!menuMovil)}
          className="lg:hidden bg-lime-400 text-zinc-950 font-black text-xs px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
        >
          {menuMovil ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>Menú</span>
        </button>
      </div>

      {/* Menú móvil desplegable */}
      {menuMovil && (
        <div className="lg:hidden bg-zinc-900 border border-lime-400/40 rounded-2xl p-2 space-y-1.5">
          {TABS_ADMIN.map((t) => {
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

      {/* Pestañas escritorio */}
      <div className="hidden lg:grid lg:grid-cols-8 gap-1.5 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_ADMIN.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                tab === t.id
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =========================================================
          PESTAÑA 1: PERSONAL Y TURNOS
         ========================================================= */}
      {tab === "personal" && (
        <div className="space-y-6">
          <form
            onSubmit={handleCrearStaff}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-bold text-white text-base">
              Agregar Integrante del Equipo
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Nombre completo"
                value={newStaff.name}
                onChange={(e) =>
                  setNewStaff({ ...newStaff, name: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm outline-none"
              />
              <input
                type="email"
                name="nuevo_integrante_correo"
                autoComplete="off"
                required
                placeholder="profe@cgcenter.com"
                value={newStaff.email}
                onChange={(e) =>
                  setNewStaff({ ...newStaff, email: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-lime-400"
              />

              <input
                type="password"
                name="nuevo_integrante_clave"
                autoComplete="new-password"
                required
                placeholder="Contraseña inicial"
                value={newStaff.password}
                onChange={(e) =>
                  setNewStaff({ ...newStaff, password: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-lime-400"
              />
              <select
                value={newStaff.role}
                onChange={(e) =>
                  setNewStaff({ ...newStaff, role: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm outline-none"
              >
                <option value="employee">Recepción</option>
                <option value="trainer">Profesor</option>
                <option value="maintenance">Mantenimiento</option>
              </select>
            </div>
            <button
              type="submit"
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Guardar Integrante
            </button>
          </form>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-base">
              Equipo Activo ({empleadosActivos.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {empleadosActivos.map((emp) => (
                <div
                  key={emp._id}
                  className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white text-sm">
                      {emp.name}
                    </div>
                    <div className="text-xs text-lime-400">
                      {emp.role === "employee"
                        ? "Recepción"
                        : emp.role === "trainer"
                          ? "Profesor"
                          : "Mantenimiento"}
                    </div>
                    <div className="text-[11px] text-zinc-500">{emp.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEliminarStaff(emp)}
                    className="p-2 rounded-xl text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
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
          PESTAÑA 3: CLIENTES, COBRO CON DESCUENTO Y SUMAR PUNTOS
         ========================================================= */}
      {tab === "clientes" && (
        <div className="space-y-5">
          {clientesPendientes.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-400/50 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-amber-300">
                Solicitudes pendientes ({clientesPendientes.length})
              </div>
              {clientesPendientes.map((sol) => (
                <div
                  key={sol._id}
                  className="bg-zinc-950/90 border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <strong className="text-white">{sol.name}</strong> · DNI:{" "}
                    {sol.dni}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleAprobarCliente(sol, true)}
                      className="bg-lime-400 text-zinc-950 font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Aprobar + Cobrar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAprobarCliente(sol, false)}
                      className="bg-zinc-800 text-white px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Solo Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRechazarCliente(sol)}
                      className="p-1.5 text-zinc-400 hover:text-red-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Buscador, valor cuota base, descuento (%) y filtros */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Buscar socio por DNI, apellido o nombre..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400">Cuota base ($):</span>
                  <input
                    type="number"
                    value={cuotaBaseARS}
                    onChange={(e) => setCuotaBaseARS(e.target.value)}
                    className="w-24 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs font-bold text-lime-400 outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400">Descuento:</span>
                  <div className="relative w-20">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={descuentoAdminPct}
                      onChange={(e) => setDescuentoAdminPct(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-2.5 pr-6 py-1.5 text-xs font-bold text-sky-400 outline-none"
                    />
                    <span className="absolute right-2.5 top-1.5 text-xs font-black text-zinc-400 pointer-events-none">
                      %
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "todos", label: "Todos" },
                { id: "al_dia", label: "Al día" },
                { id: "parcial", label: "Con saldo parcial" },
                { id: "por_vencer", label: "Por vencer" },
                { id: "vence_hoy", label: "Vence hoy" },
                { id: "vencido", label: "Vencidos (1-3 clases)" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setClientFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    clientFilter === f.id
                      ? "bg-lime-400 text-zinc-950"
                      : "bg-zinc-950 text-zinc-400 border border-zinc-800"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Lista de socios con acciones directas y panel desplegable de Sumar Puntos / Cantina */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 divide-y divide-zinc-800">
            {clientesFiltrados.map((c) => {
              const info = clasificarEstadoCliente(c);
              const alDiaPuntos = esSocioAlDiaParaPuntos(c);
              const abierto = managedClientId === c._id;
              const pctDesc = Math.min(
                100,
                Math.max(0, Number(descuentoAdminPct) || 0),
              );
              const baseSocio =
                (c.membership?.balanceDue || 0) > 0
                  ? c.membership.balanceDue
                  : Number(cuotaBaseARS) || 45000;
              const montoCobroVisual = Math.max(
                0,
                baseSocio - Math.round((baseSocio * pctDesc) / 100),
              );

              return (
                <div key={c._id} className="py-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-bold text-white text-sm flex flex-wrap items-center gap-2">
                        <span>{c.name}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            info.badge === "green"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : info.badge === "amber"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-red-500/20 text-red-300"
                          }`}
                        >
                          {info.label}
                        </span>
                      </div>
                      <div className="text-zinc-400">
                        DNI: <strong>{c.dni || "S/D"}</strong> · Vencimiento:{" "}
                        <strong>
                          {c.membership?.dueDate
                            ? new Date(c.membership.dueDate).toLocaleDateString(
                                "es-AR",
                              )
                            : "Sin fecha"}
                        </strong>{" "}
                        · Canjeables:{" "}
                        <strong className="text-lime-400">
                          {c.points?.redeemable ?? 0} pts
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setManagedClientId(abierto ? "" : c._id);
                          if (!selectedProdForClient && products[0]) {
                            setSelectedProdForClient(products[0]._id);
                          }
                        }}
                        className="bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-300 font-bold px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {abierto ? "Cerrar Puntos" : "+ Puntos / Cantina"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleResetDni(c)}
                        className="bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-zinc-300 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Clave = DNI
                      </button>

                      {info.estado === "vencido" && (
                        <button
                          type="button"
                          onClick={() => handleSumarTolerancia(c)}
                          className="bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold px-2.5 py-1.5 rounded-xl cursor-pointer"
                        >
                          +1 Tolerancia ({c.membership?.graceClassesUsed || 0}
                          /3)
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCobrarCuota(c)}
                        className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold px-3 py-1.5 rounded-xl cursor-pointer"
                      >
                        {alDiaPuntos
                          ? `Cobrar $${montoCobroVisual.toLocaleString("es-AR")}${pctDesc > 0 ? ` (-${pctDesc}%)` : ""} (+${pointsForm.onTimeRenewal} pts)`
                          : `Cobrar $${montoCobroVisual.toLocaleString("es-AR")}${pctDesc > 0 ? ` (-${pctDesc}%)` : ""} (Sin pts)`}
                      </button>
                    </div>
                  </div>

                  {/* Panel desplegable de Administración para sumar puntos y productos al socio */}
                  {abierto && (
                    <div className="bg-zinc-950 border border-sky-400/40 rounded-2xl p-3.5 grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                      <div className="space-y-2">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-sky-400" />{" "}
                          Acreditar Bonos Rápidos a {c.name}:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handlePromoCliente(c, "ig_story")}
                            className="bg-zinc-900 hover:bg-zinc-800 border border-pink-500/40 text-pink-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" /> Historia IG (+
                            {pointsForm.igStory} pts)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handlePromoCliente(c, "google_review")
                            }
                            className="bg-zinc-900 hover:bg-zinc-800 border border-amber-400/40 text-amber-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" /> Reseña Google (+
                            {pointsForm.googleReview} pts)
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <ShoppingBag className="w-3.5 h-3.5 text-lime-400" />{" "}
                          Compra o Canje de Producto:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={
                              selectedProdForClient || products[0]?._id || ""
                            }
                            onChange={(e) =>
                              setSelectedProdForClient(e.target.value)
                            }
                            className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs outline-none"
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
                            onClick={() => handleProductoCliente(c, "buy")}
                            className="bg-lime-400 text-zinc-950 font-bold px-3 py-2 rounded-xl cursor-pointer"
                          >
                            Cobrar (+pts)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleProductoCliente(c, "redeem")}
                            className="bg-zinc-800 text-amber-300 font-bold px-3 py-2 rounded-xl cursor-pointer"
                          >
                            Canjear
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 4: CLASES GRUPALES (CREAR, VER Y EDITAR TODAS)
         ========================================================= */}
      {tab === "clases" && (
        <div className="space-y-6">
          <form
            onSubmit={handleCrearClase}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-bold text-white text-base">
              Crear Nueva Clase Grupal
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <input
                type="text"
                required
                placeholder="Nombre (ej: Funcional, Boxeo...)"
                value={newClass.title}
                onChange={(e) =>
                  setNewClass({ ...newClass, title: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <select
                value={newClass.dayOfWeek}
                onChange={(e) =>
                  setNewClass({ ...newClass, dayOfWeek: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              >
                {DIAS_SEMANA.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={newClass.startTime}
                onChange={(e) =>
                  setNewClass({ ...newClass, startTime: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <select
                value={newClass.trainerId}
                onChange={(e) =>
                  setNewClass({ ...newClass, trainerId: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              >
                <option value="">Profesor a cargo...</option>
                {profesores.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Cupo máximo"
                value={newClass.maxCapacity}
                onChange={(e) =>
                  setNewClass({ ...newClass, maxCapacity: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <input
                type="text"
                placeholder="Precio opcional (ej: $5.000)"
                value={newClass.price}
                onChange={(e) =>
                  setNewClass({ ...newClass, price: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <select
                value={newClass.recurrenceType}
                onChange={(e) =>
                  setNewClass({ ...newClass, recurrenceType: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              >
                <option value="annual">Todo el año (semanal)</option>
                <option value="monthly">Mensual</option>
                <option value="weekly">Semanal</option>
              </select>
              <input
                type="date"
                value={newClass.startDate}
                onChange={(e) =>
                  setNewClass({ ...newClass, startDate: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
            </div>

            <button
              type="submit"
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Guardar Clase
            </button>
          </form>

          {/* Listado completo de clases creadas con edición inline */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-white text-base">
                  Clases Activas en el Calendario ({classes.length})
                </h3>
                <p className="text-xs text-zinc-400">
                  Todas estas clases se muestran automáticamente en el Inicio y
                  en la agenda de los socios. Podés editarlas o quitarlas cuando
                  quieras.
                </p>
              </div>
            </div>

            {classes.length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                No hay clases cargadas todavía. Usá el formulario de arriba para
                crear la primera.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {classes.map((cls) => {
                  const editando = editingClassId === cls._id;

                  return (
                    <div
                      key={cls._id}
                      className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-4"
                    >
                      {editando ? (
                        <div className="space-y-2.5 text-xs">
                          <div className="font-bold text-sky-400">
                            Editando clase
                          </div>
                          <input
                            type="text"
                            value={editClassForm.title}
                            onChange={(e) =>
                              setEditClassForm({
                                ...editClassForm,
                                title: e.target.value,
                              })
                            }
                            placeholder="Nombre de la clase"
                            className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-white outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={editClassForm.dayOfWeek}
                              onChange={(e) =>
                                setEditClassForm({
                                  ...editClassForm,
                                  dayOfWeek: e.target.value,
                                })
                              }
                              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 outline-none"
                            >
                              {DIAS_SEMANA.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                            <input
                              type="time"
                              value={editClassForm.startTime}
                              onChange={(e) =>
                                setEditClassForm({
                                  ...editClassForm,
                                  startTime: e.target.value,
                                })
                              }
                              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 outline-none"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={editClassForm.trainerId}
                              onChange={(e) =>
                                setEditClassForm({
                                  ...editClassForm,
                                  trainerId: e.target.value,
                                })
                              }
                              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 outline-none"
                            >
                              <option value="">Staff CG</option>
                              {profesores.map((p) => (
                                <option key={p._id} value={p._id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              value={editClassForm.maxCapacity}
                              onChange={(e) =>
                                setEditClassForm({
                                  ...editClassForm,
                                  maxCapacity: e.target.value,
                                })
                              }
                              placeholder="Cupo"
                              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 outline-none"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editClassForm.price}
                              onChange={(e) =>
                                setEditClassForm({
                                  ...editClassForm,
                                  price: e.target.value,
                                })
                              }
                              placeholder="Precio opcional"
                              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 outline-none"
                            />
                            <select
                              value={editClassForm.recurrenceType}
                              onChange={(e) =>
                                setEditClassForm({
                                  ...editClassForm,
                                  recurrenceType: e.target.value,
                                })
                              }
                              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 outline-none"
                            >
                              <option value="annual">Todo el año</option>
                              <option value="monthly">Mensual</option>
                              <option value="weekly">Semanal</option>
                            </select>
                          </div>

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingClassId("")}
                              className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleGuardarEdicionClase(cls._id)}
                              className="px-3.5 py-1.5 rounded-xl bg-lime-400 text-zinc-950 font-bold cursor-pointer"
                            >
                              Guardar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="text-xs font-bold text-lime-400">
                              {cls.dayOfWeek} · {cls.startTime} hs
                            </div>
                            <div className="font-bold text-white text-sm">
                              {cls.title}
                            </div>
                            <div className="text-xs text-zinc-400">
                              Profe: {cls.trainer?.name || "Staff CG"} · Cupo:{" "}
                              {cls.maxCapacity}
                            </div>
                            {cls.price && (
                              <div className="text-[11px] font-bold text-sky-400">
                                Arancel: {cls.price}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => abrirEdicionClase(cls)}
                              className="p-1.5 rounded-lg text-sky-400 hover:bg-sky-500/10 cursor-pointer"
                              title="Editar clase"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminarClase(cls)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                              title="Eliminar clase"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 5: EDITAR INICIO (CARTELES ILIMITADOS CON FECHA Y HORA)
         ========================================================= */}
      {tab === "inicio" && (
        <div className="space-y-6">
          <form
            onSubmit={handlePublicarCartel}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <div>
              <h3 className="font-bold text-white text-base">
                Publicar Nuevo Cartel, Evento o Aviso en el Inicio
              </h3>
              <p className="text-xs text-zinc-400">
                Podés publicar todos los avisos que necesites al mismo tiempo.
                Cada uno muestra su fecha y hora en la portada y se oculta solo
                al vencer.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Color del Cartel
                </label>
                <select
                  value={newNotice.type}
                  onChange={(e) =>
                    setNewNotice({ ...newNotice, type: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                >
                  <option value="sky">Celeste (Evento / Novedad)</option>
                  <option value="lime">Verde (Abierto / Promo)</option>
                  <option value="amber">
                    Ámbar (Clase Especial / Horario)
                  </option>
                  <option value="red">Rojo (Feriado / Cerrado)</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Etiqueta superior (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: GRAN EVENTO · FERIADO"
                  value={newNotice.badge}
                  onChange={(e) =>
                    setNewNotice({ ...newNotice, badge: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Precio / Entrada (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: $5.000 o Entrada Libre"
                  value={newNotice.price}
                  onChange={(e) =>
                    setNewNotice({ ...newNotice, price: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-zinc-400 mb-1">
                  Título Principal *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Gran Fiesta Aniversario CG Center"
                  value={newNotice.title}
                  onChange={(e) =>
                    setNewNotice({ ...newNotice, title: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-zinc-400 mb-1">
                  Descripción o detalle (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Música en vivo, sorteos y barra saludable para todos los socios"
                  value={newNotice.subtitle}
                  onChange={(e) =>
                    setNewNotice({ ...newNotice, subtitle: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Fecha del Evento / Límite
                </label>
                <input
                  type="date"
                  value={newNotice.eventDate}
                  onChange={(e) =>
                    setNewNotice({ ...newNotice, eventDate: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Hora Exacta (Reloj)
                </label>
                <input
                  type="time"
                  value={newNotice.eventTime}
                  onChange={(e) =>
                    setNewNotice({ ...newNotice, eventTime: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs px-5 py-3 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Publicar en el Inicio
            </button>
          </form>

          {/* Listado de carteles publicados activos */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm">
              Carteles Publicados Actualmente (
              {(siteConfig?.publicNotices || []).length})
            </h3>

            {(siteConfig?.publicNotices || []).length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                No hay carteles publicados todavía. Usá el formulario de arriba
                para agregar uno o varios.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(siteConfig?.publicNotices || []).map((n) => (
                  <div
                    key={n._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-sky-400">
                        {n.badge || "Cartel Público"}{" "}
                        {n.eventDate
                          ? `· ${n.eventDate.split("-").reverse().join("/")}`
                          : ""}
                        {n.eventTime ? ` ${n.eventTime} hs` : ""}
                      </div>
                      <div className="font-black text-white text-sm">
                        {n.title}
                      </div>
                      {n.subtitle && (
                        <div className="text-zinc-400">{n.subtitle}</div>
                      )}
                      {n.price && (
                        <div className="text-lime-400 font-bold">{n.price}</div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleEliminarCartel(n._id)}
                      className="p-2 rounded-xl text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      title="Eliminar cartel"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 6: CAJA, EDICIÓN DE PRODUCTOS Y CONFIGURACIÓN DE PUNTOS
         ========================================================= */}
      {tab === "caja" && (
        <div className="space-y-6">
          {/* Arqueo Diario, Semanal, Mensual y Anual */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-zinc-900/90 border border-lime-400/40 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                CAJA DE HOY (DIARIA)
              </div>
              <div className="text-2xl font-black text-lime-400 mt-1">
                ${cajaDiaria.toLocaleString("es-AR")}
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                Cuotas: ${cajaDiariaCuotas.toLocaleString("es-AR")} · Prod: $
                {cajaDiariaProd.toLocaleString("es-AR")}
              </div>
            </div>

            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                ESTA SEMANA (7 DÍAS)
              </div>
              <div className="text-2xl font-black text-white mt-1">
                ${cajaSemanal.toLocaleString("es-AR")}
              </div>
            </div>

            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                ESTE MES
              </div>
              <div className="text-2xl font-black text-white mt-1">
                ${cajaMensual.toLocaleString("es-AR")}
              </div>
            </div>

            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                ACUMULADO ANUAL ({new Date().getFullYear()})
              </div>
              <div className="text-2xl font-black text-white mt-1">
                ${cajaAnual.toLocaleString("es-AR")}
              </div>
            </div>
          </div>

          {/* Tabla de Puntos del Gimnasio (Editable mientras NO haya desafío activo) */}
          <form
            onSubmit={handleGuardarTablaPuntos}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-white text-base">
                  Tabla de Puntos del Gimnasio
                </h3>
                <p className="text-xs text-zinc-400">
                  Podés modificar cuántos puntos otorga cada acción siempre que
                  no haya un desafío activo.
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${
                  hayDesafioActivo
                    ? "bg-amber-500/15 border-amber-400/40 text-amber-300"
                    : "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                }`}
              >
                {hayDesafioActivo ? (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Bloqueado durante desafío
                    activo
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Editable (Sin desafío
                    activo)
                  </>
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Cuota al día (pts)
                </label>
                <input
                  type="number"
                  disabled={hayDesafioActivo}
                  value={pointsForm.onTimeRenewal}
                  onChange={(e) =>
                    setPointsForm({
                      ...pointsForm,
                      onTimeRenewal: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 disabled:opacity-50 rounded-xl px-3 py-2 font-bold text-lime-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Reseña Google (pts)
                </label>
                <input
                  type="number"
                  disabled={hayDesafioActivo}
                  value={pointsForm.googleReview}
                  onChange={(e) =>
                    setPointsForm({
                      ...pointsForm,
                      googleReview: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 disabled:opacity-50 rounded-xl px-3 py-2 font-bold text-lime-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Historia IG (pts)
                </label>
                <input
                  type="number"
                  disabled={hayDesafioActivo}
                  value={pointsForm.igStory}
                  onChange={(e) =>
                    setPointsForm({ ...pointsForm, igStory: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 disabled:opacity-50 rounded-xl px-3 py-2 font-bold text-lime-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Reserva Clase (pts)
                </label>
                <input
                  type="number"
                  disabled={hayDesafioActivo}
                  value={pointsForm.classBooking}
                  onChange={(e) =>
                    setPointsForm({
                      ...pointsForm,
                      classBooking: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 disabled:opacity-50 rounded-xl px-3 py-2 font-bold text-lime-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Post Muro (pts)
                </label>
                <input
                  type="number"
                  disabled={hayDesafioActivo}
                  value={pointsForm.communityPost}
                  onChange={(e) =>
                    setPointsForm({
                      ...pointsForm,
                      communityPost: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 disabled:opacity-50 rounded-xl px-3 py-2 font-bold text-lime-400 outline-none"
                />
              </div>
            </div>

            {!hayDesafioActivo && (
              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Guardar Valores de Puntos
              </button>
            )}
          </form>

          {/* Crear Producto */}
          <form
            onSubmit={handleCrearProducto}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-bold text-white text-base">
              Crear Producto o Premio Canjeable
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
              <input
                type="text"
                required
                placeholder="Producto (ej: Agua Chica)"
                value={newProd.name}
                onChange={(e) =>
                  setNewProd({ ...newProd, name: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <input
                type="number"
                required
                placeholder="Precio ($)"
                value={newProd.price}
                onChange={(e) =>
                  setNewProd({ ...newProd, price: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <input
                type="number"
                placeholder="Puntos que suma"
                value={newProd.pointsAwarded}
                onChange={(e) =>
                  setNewProd({ ...newProd, pointsAwarded: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <label className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newProd.isRedeemable}
                  onChange={(e) =>
                    setNewProd({ ...newProd, isRedeemable: e.target.checked })
                  }
                />
                <span>Canjeable ({newProd.isRedeemable ? "Sí" : "No"})</span>
              </label>
              {newProd.isRedeemable ? (
                <input
                  type="number"
                  placeholder="Costo canje (pts)"
                  value={newProd.redeemCostPoints}
                  onChange={(e) =>
                    setNewProd({
                      ...newProd,
                      redeemCostPoints: e.target.value,
                    })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              ) : (
                <button
                  type="submit"
                  className="bg-lime-400 text-zinc-950 font-bold rounded-xl py-2.5 cursor-pointer"
                >
                  Guardar Producto
                </button>
              )}
            </div>
            {newProd.isRedeemable && (
              <button
                type="submit"
                className="bg-lime-400 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Guardar Producto Canjeable
              </button>
            )}
          </form>

          {/* Lista de Productos con Botón Editar + Historial */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm">
                Lista de Precios y Puntos (Editables)
              </h3>
              <div className="space-y-2.5">
                {products.map((p) => {
                  const editando = editingProdId === p._id;
                  return (
                    <div
                      key={p._id}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-2"
                    >
                      {editando ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Nombre
                              </label>
                              <input
                                type="text"
                                value={editProdForm.name}
                                onChange={(e) =>
                                  setEditProdForm({
                                    ...editProdForm,
                                    name: e.target.value,
                                  })
                                }
                                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Precio ($) (Siempre editable)
                              </label>
                              <input
                                type="number"
                                value={editProdForm.price}
                                onChange={(e) =>
                                  setEditProdForm({
                                    ...editProdForm,
                                    price: e.target.value,
                                  })
                                }
                                className="w-full bg-zinc-900 border border-lime-400/50 rounded-lg px-2.5 py-1.5 font-bold text-lime-400 outline-none"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Puntos al comprar{" "}
                                {hayDesafioActivo ? "(Bloqueado)" : ""}
                              </label>
                              <input
                                type="number"
                                disabled={hayDesafioActivo}
                                value={editProdForm.pointsAwarded}
                                onChange={(e) =>
                                  setEditProdForm({
                                    ...editProdForm,
                                    pointsAwarded: e.target.value,
                                  })
                                }
                                className="w-full bg-zinc-900 border border-zinc-700 disabled:opacity-50 rounded-lg px-2.5 py-1.5 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Costo canje (pts){" "}
                                {hayDesafioActivo ? "(Bloqueado)" : ""}
                              </label>
                              <input
                                type="number"
                                disabled={hayDesafioActivo}
                                value={editProdForm.redeemCostPoints}
                                onChange={(e) =>
                                  setEditProdForm({
                                    ...editProdForm,
                                    redeemCostPoints: e.target.value,
                                  })
                                }
                                className="w-full bg-zinc-900 border border-zinc-700 disabled:opacity-50 rounded-lg px-2.5 py-1.5 outline-none"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editProdForm.isRedeemable}
                                onChange={(e) =>
                                  setEditProdForm({
                                    ...editProdForm,
                                    isRedeemable: e.target.checked,
                                  })
                                }
                              />
                              <span>Canjeable por puntos</span>
                            </label>

                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingProdId("")}
                                className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleGuardarEdicionProducto(p._id)
                                }
                                className="px-3 py-1 rounded-lg bg-lime-400 text-zinc-950 font-bold cursor-pointer"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-white">{p.name}</div>
                            <div className="text-lime-400">
                              ${p.price.toLocaleString("es-AR")} · Suma{" "}
                              {p.pointsAwarded} pts
                              {p.isRedeemable
                                ? ` · Canje: ${p.redeemCostPoints} pts`
                                : ""}
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => abrirEdicionProducto(p)}
                              className="p-1.5 rounded-lg text-sky-400 hover:bg-sky-500/10 cursor-pointer"
                              title="Editar precio o puntos"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminarProducto(p._id)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 cursor-pointer"
                              title="Eliminar producto"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm">
                Historial de Movimientos
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {transactions.slice(0, 30).map((t) => (
                  <div
                    key={t._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">
                        {t.description}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        Socio: {t.client?.name || "—"} · Registró:{" "}
                        {t.staff?.name || t.handledBy?.name || "—"}
                      </div>
                    </div>
                    <div className="text-right">
                      {t.amountARS > 0 && (
                        <div className="font-black text-lime-400">
                          +${t.amountARS.toLocaleString("es-AR")}
                        </div>
                      )}
                      {t.pointsDelta !== 0 && (
                        <div className="text-[11px] text-zinc-300">
                          {t.pointsDelta > 0
                            ? `+${t.pointsDelta} pts`
                            : `${t.pointsDelta} pts`}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 7: DESAFÍOS Y BUZÓN
         ========================================================= */}
      {tab === "desafios" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={handleCrearDesafio}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-bold text-white text-base">
                Crear Desafío con Premio
              </h3>
              <p className="text-xs text-zinc-400">
                Mientras un desafío esté activo, los puntos de cuotas y
                productos quedan protegidos sin cambios.
              </p>
              <input
                type="text"
                required
                placeholder="Título (ej: Desafío Mes de Diciembre)"
                value={newChallenge.title}
                onChange={(e) =>
                  setNewChallenge({ ...newChallenge, title: e.target.value })
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  value={newChallenge.period}
                  onChange={(e) =>
                    setNewChallenge({ ...newChallenge, period: e.target.value })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                >
                  <option value="weekly">Ranking Semanal</option>
                  <option value="monthly">Ranking Mensual</option>
                  <option value="annual">Ranking Anual</option>
                </select>
                <input
                  type="date"
                  required
                  value={newChallenge.endDate}
                  onChange={(e) =>
                    setNewChallenge({
                      ...newChallenge,
                      endDate: e.target.value,
                    })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Premio (ej: 1 Mes Gratis + 20% Descuento Próxima Cuota)"
                value={newChallenge.prize}
                onChange={(e) =>
                  setNewChallenge({ ...newChallenge, prize: e.target.value })
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                className="bg-lime-400 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
              >
                Iniciar Desafío
              </button>
            </form>

            {activeChallenges.map((ch) => (
              <div
                key={ch._id}
                className="bg-zinc-900/85 border border-lime-400/40 rounded-2xl p-4 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-white text-sm">{ch.title}</div>
                  <div className="text-lime-400">Premio: {ch.prize}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCerrarDesafio(ch)}
                  className="bg-amber-400 text-zinc-950 font-bold px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5" /> Cerrar y Premiar
                </button>
              </div>
            ))}
          </div>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-lime-400" /> Buzón de
              Sugerencias ({feedbackList.length})
            </h3>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {feedbackList.map((fb) => (
                <div
                  key={fb._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-1"
                >
                  <div className="flex justify-between">
                    <span className="font-bold text-lime-400 uppercase">
                      {fb.category}
                    </span>
                    <span className="text-zinc-500">
                      {fb.isAnonymous ? "Anónimo" : fb.senderName || "Socio"}
                    </span>
                  </div>
                  <p className="text-zinc-200">{fb.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 8: COMUNIDAD COLORIDA
         ========================================================= */}
      {tab === "comunidad" && (
        <CommunityFeedPanel
          user={user}
          posts={posts}
          pointsForPost={pointsForm.communityPost}
          canCreate={true}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}
    </div>
  );
}
