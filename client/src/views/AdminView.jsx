import { useState, useEffect } from "react";
import {
  Users,
  MessageCircle,
  UserCheck,
  Calendar,
  Megaphone,
  Package,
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
  Play,
  RotateCcw,
  ShieldAlert,
  UserPlus,
  Phone,
  Mail,
  CheckCircle2,
  FileSpreadsheet,
  Dumbbell,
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

const CATEGORIAS_PROD = [
  { id: "suplementos", label: "Suplementos" },
  { id: "bebidas", label: "Bebidas / Cantina" },
  { id: "ropa", label: "Ropa / Indumentaria" },
  { id: "accesorios", label: "Accesorios" },
];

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
  const [tab, setTab] = useState("clientes");
  const [menuMovil, setMenuMovil] = useState(false);

  const [confirmState, setConfirmState] = useState(null);

  // Doble seguro con contraseña para Iniciar o Reiniciar a 0 el Ranking Anual
  const [rankingSecurityModal, setRankingSecurityModal] = useState(null);
  const [rankingAdminPassword, setRankingAdminPassword] = useState("");
  const [rankingSecurityLoading, setRankingSecurityLoading] = useState(false);

  // Modal blanquear clave de empleado
  const [resetStaffModal, setResetStaffModal] = useState(null);
  const [resetStaffPassword, setResetStaffPassword] = useState("");
  const [resetStaffLoading, setResetStaffLoading] = useState(false);

  // 1. Alta rápida de empleado con permisos y horarios
  const [newStaff, setNewStaff] = useState({
    name: "",
    email: "",
    password: "",
    role: "employee",
    permissions: {
      canGivePoints: true,
      canCreateRoutines: false,
      canManageStock: false,
      canRegisterClients: true,
    },
    workSchedule: {
      days: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
      startTime: "07:00",
      endTime: "22:00",
    },
  });

  // 2. Gestión de socios
  const [clientSearch, setClientSearch] = useState("");
  const [managedClientId, setManagedClientId] = useState("");
  const [selectedProdForClient, setSelectedProdForClient] = useState("");
  const [prodQtyForClient, setProdQtyForClient] = useState(1);
  const [exportingExcel, setExportingExcel] = useState(false);

  const [newClientForm, setNewClientForm] = useState({
    name: "",
    dni: "",
    phone: "",
    email: "",
    assignedTrainer: "",
  });

  const [editingClientId, setEditingClientId] = useState("");
  const [editClientForm, setEditClientForm] = useState({
    name: "",
    dni: "",
    phone: "",
    email: "",
    assignedTrainer: "",
  });

  // 3. Nueva clase grupal y edición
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

  // 4. Nuevo cartel / evento público
  const [newNotice, setNewNotice] = useState({
    type: "sky",
    badge: "",
    title: "",
    subtitle: "",
    price: "",
    eventDate: "",
    eventTime: "",
  });

  // 5. Productos, Stock y Configuración global de puntos
  const [newProd, setNewProd] = useState({
    name: "",
    category: "suplementos",
    stock: "10",
    price: "",
    pointsAwarded: "10",
    isRedeemable: false,
    redeemCostPoints: "0",
  });
  const [editingProdId, setEditingProdId] = useState("");
  const [editProdForm, setEditProdForm] = useState({
    name: "",
    category: "suplementos",
    stock: "0",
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

  const rankingAnualIniciado = Boolean(siteConfig?.annualRankingStarted);
  const activeChallenges = challengesData?.activeChallenges || [];
  const hayDesafioActivo = activeChallenges.length > 0;

  // Estadísticas de Stock y Movimientos del Día
  const hoyStr = new Date().toDateString();
  const movimientosHoy = transactions.filter(
    (t) => new Date(t.createdAt).toDateString() === hoyStr,
  );
  const unidadesVendidasHoy = movimientosHoy
    .filter((t) => t.type === "product_sale")
    .reduce((acc, t) => acc + (t.quantity || 1), 0);
  const puntosOtorgadosHoy = movimientosHoy
    .filter((t) => (t.pointsDelta || 0) > 0)
    .reduce((acc, t) => acc + (t.pointsDelta || 0), 0);
  const canjesHoy = movimientosHoy.filter(
    (t) => t.type === "point_redeem",
  ).length;
  const totalUnidadesStock = products.reduce(
    (acc, p) => acc + (p.stock || 0),
    0,
  );
  const productosBajoStock = products.filter((p) => (p.stock || 0) <= 5);

  // =========================================================
  // HANDLERS DOBLE SEGURO RANKING ANUAL
  // =========================================================
  const abrirSeguroRanking = (modo) => {
    setRankingAdminPassword("");
    setRankingSecurityModal(modo);
  };

  const ejecutarCambioRanking = async (e) => {
    e.preventDefault();
    if (!rankingSecurityModal || !rankingAdminPassword.trim()) return;
    setRankingSecurityLoading(true);
    try {
      const endpoint =
        rankingSecurityModal === "start"
          ? "/ops/ranking/start"
          : "/ops/ranking/reset";

      await api.post(endpoint, { password: rankingAdminPassword });
      setRankingSecurityModal(null);
      setRankingAdminPassword("");
      notificar(
        rankingSecurityModal === "start"
          ? "¡Tabla Anual iniciada desde 0! Ya podés sumar puntos."
          : "Tabla Anual pausada y reiniciada a 0 (respaldo guardado).",
      );
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error ||
          "Contraseña incorrecta o error al actualizar el ranking.",
      );
    } finally {
      setRankingSecurityLoading(false);
    }
  };

  // =========================================================
  // HANDLERS PERSONAL Y BLANQUEO DE CLAVE
  // =========================================================
  const handleCrearStaff = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/staff", newStaff);
      setNewStaff({
        name: "",
        email: "",
        password: "",
        role: "employee",
        permissions: {
          canGivePoints: true,
          canCreateRoutines: false,
          canManageStock: false,
          canRegisterClients: true,
        },
        workSchedule: {
          days: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
          startTime: "07:00",
          endTime: "22:00",
        },
      });
      notificar("Integrante del equipo creado");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al crear integrante");
    }
  };

  const handleTogglePermisoStaff = async (emp, field) => {
    try {
      const valorActual = Boolean(emp.permissions?.[field]);
      await api.put(`/ops/staff/${emp._id}`, {
        permissions: { [field]: !valorActual },
      });
      notificar("Permiso actualizado");
      onRefresh();
    } catch {
      notificar("No se pudo actualizar el permiso");
    }
  };

  const handleConfirmarBlanqueoStaff = async (e) => {
    e.preventDefault();
    if (!resetStaffModal || resetStaffPassword.trim().length < 4) {
      notificar("Ingresá una nueva clave de al menos 4 caracteres");
      return;
    }
    setResetStaffLoading(true);
    try {
      await api.post(`/ops/staff/${resetStaffModal._id}/reset-password`, {
        newPassword: resetStaffPassword.trim(),
      });
      notificar(`¡Clave actualizada para ${resetStaffModal.name}!`);
      setResetStaffModal(null);
      setResetStaffPassword("");
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo blanquear la contraseña",
      );
    } finally {
      setResetStaffLoading(false);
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

  // =========================================================
  // HANDLERS SOCIOS, EXCEL Y BAJA SEGURA
  // =========================================================
  const handleExportarExcel = async () => {
    setExportingExcel(true);
    try {
      const response = await api.get("/ops/clients/export-excel", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `Socios_CG_Center_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      notificar("Excel descargado con todos los socios");
    } catch {
      notificar("No se pudo generar el archivo Excel");
    } finally {
      setExportingExcel(false);
    }
  };

  const handleCrearSocioRapido = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/clients", {
        ...newClientForm,
        assignedTrainer: newClientForm.assignedTrainer || null,
      });
      setNewClientForm({
        name: "",
        dni: "",
        phone: "",
        email: "",
        assignedTrainer: "",
      });
      notificar("¡Socio registrado con éxito (Clave inicial = DNI)!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo registrar el socio");
    }
  };

  const abrirEdicionSocio = (c) => {
    setEditingClientId(c._id);
    setEditClientForm({
      name: c.name || "",
      dni: c.dni || "",
      phone: c.phone || "",
      email: c.email || "",
      assignedTrainer: c.assignedTrainer?._id || c.assignedTrainer || "",
    });
  };

  const handleGuardarEdicionSocio = async (clientId) => {
    try {
      await api.put(`/ops/clients/${clientId}`, {
        ...editClientForm,
        assignedTrainer: editClientForm.assignedTrainer || null,
      });
      setEditingClientId("");
      notificar("Datos del socio actualizados");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al actualizar socio");
    }
  };

  const handleBajaSeguraSocio = (c) => {
    setConfirmState({
      title: "Dar de baja socio (con resguardo histórico)",
      message: `¿Dar de baja a ${c.name} (DNI ${c.dni})? Sus datos quedan resguardados en el Excel histórico y su DNI queda libre por si vuelve en el futuro.`,
      confirmText: "Confirmar baja",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/clients/${c._id}`);
          notificar("Socio dado de baja y resguardado en historial");
          onRefresh();
        } catch (err) {
          notificar(
            err.response?.data?.error || "No se pudo dar de baja al socio",
          );
        }
      },
    });
  };

  const handleAprobarCliente = async (cliente) => {
    try {
      await api.post(`/ops/clients/${cliente._id}/approve`);
      notificar(`¡Acceso aprobado para ${cliente.name}!`);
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

  const handlePromoCliente = async (cliente, promoType) => {
    try {
      const { data } = await api.post(`/ops/clients/${cliente._id}/promo`, {
        promoType,
      });
      notificar(`¡+${data.pointsAwarded} pts acreditados a ${cliente.name}!`);
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudieron acreditar los puntos",
      );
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
        quantity: Number(prodQtyForClient) || 1,
      });
      setProdQtyForClient(1);
      notificar(
        mode === "redeem"
          ? `¡Canje registrado para ${cliente.name}!`
          : `¡Venta y puntos registrados para ${cliente.name}!`,
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al registrar producto");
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

  // =========================================================
  // HANDLERS CLASES, CARTELES, STOCK Y DESAFÍOS
  // =========================================================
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
        category: "suplementos",
        stock: "10",
        price: "",
        pointsAwarded: "10",
        isRedeemable: false,
        redeemCostPoints: "0",
      });
      notificar("Producto agregado al stock");
      onRefresh();
    } catch {
      notificar("Error al guardar producto");
    }
  };

  const abrirEdicionProducto = (p) => {
    setEditingProdId(p._id);
    setEditProdForm({
      name: p.name,
      category: p.category || "suplementos",
      stock: String(p.stock ?? 0),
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
      notificar("Producto y stock actualizados");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al actualizar producto");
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
      await api.put("/ops/points-config", {
        onTimeRenewal: Number(pointsForm.onTimeRenewal) || 0,
        googleReview: Number(pointsForm.googleReview) || 0,
        igStory: Number(pointsForm.igStory) || 0,
        classBooking: Number(pointsForm.classBooking) || 0,
        communityPost: Math.max(0, Number(pointsForm.communityPost) || 0),
      });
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
      notificar("¡Desafío iniciado! Se cuentan los puntos desde este momento.");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al iniciar desafío");
    }
  };

  const handleCerrarDesafio = (ch) => {
    setConfirmState({
      title: "Cerrar desafío y coronar ganador",
      message: `¿Cerrar "${ch.title}" ahora y premiar al socio #1 que sumó más puntos durante el desafío?`,
      confirmText: "Cerrar y premiar",
      variant: "primary",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          const { data } = await api.post(`/ops/challenges/${ch._id}/finalize`);
          const ganador = data.challenge?.winner;
          notificar(
            ganador && ganador.points > 0
              ? `¡Ganador coronado: ${ganador.name} (${ganador.points} pts)!`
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
  const profesores = staffUsers.filter(
    (u) => u.role === "trainer" || u.permissions?.canCreateRoutines === true,
  );
  const clientesPendientes = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus === "pending",
  );
  const clientesAprobados = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus !== "pending",
  );

  const qSocio = clientSearch.trim().toLowerCase();
  const clientesFiltrados = qSocio
    ? clientesAprobados.filter(
        (c) =>
          c.name.toLowerCase().includes(qSocio) ||
          (c.dni && c.dni.toLowerCase().includes(qSocio)) ||
          (c.phone && c.phone.toLowerCase().includes(qSocio)),
      )
    : clientesAprobados.slice(0, 40);

  const TABS_ADMIN = [
    { id: "clientes", label: "Socios & Puntos", icon: UserCheck },
    { id: "stock", label: "Stock & Prod.", icon: Package },
    { id: "personal", label: "Personal & Permisos", icon: Users },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
    { id: "clases", label: "Clases", icon: Calendar },
    { id: "inicio", label: "Editar Inicio", icon: Megaphone },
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

      {/* MODAL BLANQUEAR CLAVE DE EMPLEADO / PROFESOR */}
      {resetStaffModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmarBlanqueoStaff}
            className="bg-zinc-900 border border-amber-400/60 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
                <KeyRound className="w-4 h-4" />
                <span>Blanquear Contraseña de Equipo</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResetStaffModal(null);
                  setResetStaffPassword("");
                }}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-300">
              Asignale una nueva clave provisoria a{" "}
              <strong className="text-white">{resetStaffModal.name}</strong> (
              {resetStaffModal.email}).
            </p>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Nueva contraseña provisoria
              </label>
              <input
                type="text"
                required
                autoFocus
                value={resetStaffPassword}
                onChange={(e) => setResetStaffPassword(e.target.value)}
                placeholder="Ej: cgcenter2026"
                className="w-full bg-zinc-950 border border-zinc-700 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setResetStaffModal(null);
                  setResetStaffPassword("");
                }}
                className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={resetStaffLoading}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-black cursor-pointer"
              >
                {resetStaffLoading ? "Guardando..." : "Guardar Nueva Clave"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL DE DOBLE SEGURO CON CONTRASEÑA PARA INICIAR / RESETEAR RANKING ANUAL */}
      {rankingSecurityModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={ejecutarCambioRanking}
            className="bg-zinc-900 border-2 border-amber-400 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2.5 text-amber-400">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <div className="text-xs font-black uppercase tracking-wider">
                Confirmación de Seguridad Obligatoria
              </div>
            </div>

            <h3 className="text-lg font-black text-white">
              {rankingSecurityModal === "start"
                ? "¿Iniciar Tabla Anual desde 0?"
                : "¿Resetear todos los puntos a 0?"}
            </h3>

            <p className="text-xs text-zinc-300 leading-relaxed bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5">
              {rankingSecurityModal === "start"
                ? "Todos los socios comenzarán con 0 puntos y a partir de este momento cada compra, clase, post o bono sumará puntos oficiales. Además se guardará un respaldo automático previo."
                : "ATENCIÓN: Se borrarán todos los puntos actuales de todos los socios (volverán a 0) y se pausará la suma de puntos. Por seguridad se guardará una copia de respaldo automática en Soporte Master."}
            </p>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                Ingresá tu Contraseña de Administración para confirmar:
              </label>
              <input
                type="password"
                required
                autoFocus
                value={rankingAdminPassword}
                onChange={(e) => setRankingAdminPassword(e.target.value)}
                placeholder="Contraseña de Administración..."
                className="w-full bg-zinc-950 border border-zinc-700 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRankingSecurityModal(null);
                  setRankingAdminPassword("");
                }}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={rankingSecurityLoading}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-black cursor-pointer"
              >
                {rankingSecurityLoading
                  ? "Verificando..."
                  : rankingSecurityModal === "start"
                    ? "Sí, Iniciar Tabla Anual"
                    : "Sí, Resetear a 0"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cabecera */}
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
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

      {/* Tarjeta de Control Oficial del Ranking Anual */}
      <div
        className={`rounded-3xl p-4 sm:p-5 border flex flex-wrap items-center justify-between gap-4 ${
          rankingAnualIniciado
            ? "bg-emerald-500/10 border-emerald-400/40"
            : "bg-amber-500/10 border-amber-400/50"
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Trophy
              className={`w-4 h-4 ${
                rankingAnualIniciado ? "text-emerald-400" : "text-amber-400"
              }`}
            />
            <span className="text-xs font-black uppercase tracking-wider text-white">
              Estado Tabla Anual de Puntos:{" "}
              {rankingAnualIniciado ? (
                <span className="text-emerald-400">ACTIVA</span>
              ) : (
                <span className="text-amber-400">
                  EN ESPERA (TODOS EN 0 PTS)
                </span>
              )}
            </span>
          </div>
          <p className="text-xs text-zinc-300">
            {rankingAnualIniciado
              ? `Iniciada el ${
                  siteConfig?.annualRankingStartedAt
                    ? new Date(
                        siteConfig.annualRankingStartedAt,
                      ).toLocaleDateString("es-AR")
                    : "hoy"
                }. Todas las compras, clases y bonos suman puntos normalmente.`
              : "Los socios arrancan en 0 puntos. Nadie suma puntos hasta que des el OK oficial."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!rankingAnualIniciado ? (
            <button
              type="button"
              onClick={() => abrirSeguroRanking("start")}
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4" /> Dar el OK e Iniciar Tabla Anual
            </button>
          ) : (
            <button
              type="button"
              onClick={() => abrirSeguroRanking("reset")}
              className="bg-zinc-950 hover:bg-red-500/20 border border-red-500/40 text-red-300 font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Resetear a 0 / Pausar
            </button>
          )}
        </div>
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
          PESTAÑA 1: SOCIOS, ALTA RÁPIDA, PUNTOS Y VENTAS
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
                      onClick={() => handleAprobarCliente(sol)}
                      className="bg-lime-400 text-zinc-950 font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Aprobar Acceso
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

          {/* Alta rápida de nuevo socio */}
          <form
            onSubmit={handleCrearSocioRapido}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-white text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-lime-400" /> Alta Rápida de
                Nuevo Socio (Clave inicial = DNI)
              </div>

              <button
                type="button"
                onClick={handleExportarExcel}
                disabled={exportingExcel}
                className="bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {exportingExcel ? "Generando..." : "Descargar Excel de Socios"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
              <input
                type="text"
                required
                placeholder="Nombre y Apellido *"
                value={newClientForm.name}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, name: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
              />
              <input
                type="text"
                required
                placeholder="DNI (sin puntos) *"
                value={newClientForm.dni}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, dni: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
              />
              <input
                type="text"
                placeholder="Teléfono (opcional)"
                value={newClientForm.phone}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, phone: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
              />
              <input
                type="email"
                placeholder="Correo (opcional)"
                value={newClientForm.email}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, email: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
              />
              <select
                value={newClientForm.assignedTrainer}
                onChange={(e) =>
                  setNewClientForm({
                    ...newClientForm,
                    assignedTrainer: e.target.value,
                  })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                title="Profesor de referencia (opcional)"
              >
                <option value="">Profe de referencia (opc.)</option>
                {profesores.map((pr) => (
                  <option key={pr._id} value={pr._id}>
                    Prof. {pr.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black rounded-xl py-2 px-4 cursor-pointer"
              >
                + Registrar Socio
              </button>
            </div>
          </form>

          {/* Buscador */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder={`Buscar entre ${clientesAprobados.length} socios por DNI, apellido, nombre o teléfono...`}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs outline-none"
              />
            </div>
          </div>

          {/* Lista de socios */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 divide-y divide-zinc-800">
            {clientesFiltrados.map((c) => {
              const abierto = managedClientId === c._id;
              const editando = editingClientId === c._id;

              return (
                <div key={c._id} className="py-3 space-y-3">
                  {editando ? (
                    <div className="bg-zinc-950 border border-lime-400/40 rounded-2xl p-3.5 space-y-2.5 text-xs">
                      <div className="font-bold text-lime-400">
                        Editando ficha de {c.name}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                        <input
                          type="text"
                          value={editClientForm.name}
                          onChange={(e) =>
                            setEditClientForm({
                              ...editClientForm,
                              name: e.target.value,
                            })
                          }
                          placeholder="Nombre completo"
                          className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 outline-none"
                        />
                        <input
                          type="text"
                          value={editClientForm.dni}
                          onChange={(e) =>
                            setEditClientForm({
                              ...editClientForm,
                              dni: e.target.value,
                            })
                          }
                          placeholder="DNI"
                          className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 outline-none"
                        />
                        <input
                          type="text"
                          value={editClientForm.phone}
                          onChange={(e) =>
                            setEditClientForm({
                              ...editClientForm,
                              phone: e.target.value,
                            })
                          }
                          placeholder="Teléfono"
                          className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 outline-none"
                        />
                        <input
                          type="email"
                          value={editClientForm.email}
                          onChange={(e) =>
                            setEditClientForm({
                              ...editClientForm,
                              email: e.target.value,
                            })
                          }
                          placeholder="Correo electrónico"
                          className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 outline-none"
                        />
                        <select
                          value={editClientForm.assignedTrainer}
                          onChange={(e) =>
                            setEditClientForm({
                              ...editClientForm,
                              assignedTrainer: e.target.value,
                            })
                          }
                          className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 outline-none"
                        >
                          <option value="">Sin profe asignado</option>
                          {profesores.map((pr) => (
                            <option key={pr._id} value={pr._id}>
                              Prof. {pr.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingClientId("")}
                          className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGuardarEdicionSocio(c._id)}
                          className="px-3.5 py-1.5 rounded-xl bg-lime-400 text-zinc-950 font-bold cursor-pointer"
                        >
                          Guardar Cambios
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold text-white text-sm flex flex-wrap items-center gap-2">
                          <span>{c.name}</span>
                          <span className="text-[11px] bg-lime-400/15 text-lime-400 border border-lime-400/30 px-2 py-0.5 rounded-full font-black">
                            Anual: {c.points?.annual ?? 0} pts
                          </span>
                          <span className="text-[11px] bg-sky-500/15 text-sky-300 border border-sky-400/30 px-2 py-0.5 rounded-full font-bold">
                            Canjeables: {c.points?.redeemable ?? 0} pts
                          </span>
                          {c.assignedTrainer?.name && (
                            <span className="text-[11px] bg-purple-500/15 text-purple-300 border border-purple-400/30 px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                              <Dumbbell className="w-3 h-3" /> Prof.{" "}
                              {c.assignedTrainer.name}
                            </span>
                          )}
                        </div>
                        <div className="text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>
                            DNI: <strong>{c.dni || "S/D"}</strong>
                          </span>
                          {c.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {c.phone}
                            </span>
                          )}
                          {c.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3" /> {c.email}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setManagedClientId(abierto ? "" : c._id);
                            setProdQtyForClient(1);
                            if (!selectedProdForClient && products[0]) {
                              setSelectedProdForClient(products[0]._id);
                            }
                          }}
                          className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {abierto ? "Cerrar Panel" : "+ Puntos / Venta"}
                        </button>

                        <button
                          type="button"
                          onClick={() => abrirEdicionSocio(c)}
                          className="bg-zinc-950 border border-zinc-800 hover:border-sky-400 text-sky-300 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => handleResetDni(c)}
                          className="bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-zinc-300 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Clave = DNI
                        </button>

                        <button
                          type="button"
                          onClick={() => handleBajaSeguraSocio(c)}
                          className="bg-zinc-950 border border-zinc-800 hover:border-red-500/50 text-zinc-400 hover:text-red-400 p-1.5 rounded-xl cursor-pointer"
                          title="Dar de baja socio (resguarda historial)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Panel desplegable de Puntos y Productos */}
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
                            onClick={() =>
                              handlePromoCliente(c, "on_time_renewal")
                            }
                            className="bg-zinc-900 hover:bg-zinc-800 border border-emerald-500/40 text-emerald-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Cuota al
                            Día (+{pointsForm.onTimeRenewal} pts)
                          </button>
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
                          Registrar Venta o Canje de Producto:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={
                              selectedProdForClient || products[0]?._id || ""
                            }
                            onChange={(e) =>
                              setSelectedProdForClient(e.target.value)
                            }
                            className="flex-1 min-w-[160px] bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs outline-none"
                          >
                            {products.map((p) => (
                              <option key={p._id} value={p._id}>
                                {p.name} (Stock: {p.stock ?? 0} · $
                                {p.price.toLocaleString("es-AR")} · +
                                {p.pointsAwarded} pts
                                {p.isRedeemable
                                  ? ` · Canje: ${p.redeemCostPoints} pts`
                                  : ""}
                                )
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={prodQtyForClient}
                            onChange={(e) =>
                              setProdQtyForClient(e.target.value)
                            }
                            className="w-16 bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-2 text-center font-bold outline-none"
                            title="Cantidad"
                          />
                          <button
                            type="button"
                            onClick={() => handleProductoCliente(c, "buy")}
                            className="bg-lime-400 text-zinc-950 font-bold px-3 py-2 rounded-xl cursor-pointer"
                          >
                            Registrar Venta (+pts)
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
          PESTAÑA 2: CONTROL DE STOCK, PRODUCTOS Y REGLAS DE PUNTOS
         ========================================================= */}
      {tab === "stock" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-zinc-900/90 border border-lime-400/40 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                UNIDADES EN STOCK
              </div>
              <div className="text-2xl font-black text-lime-400 mt-1">
                {totalUnidadesStock}
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                En {products.length} productos activos
              </div>
            </div>

            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                ALERTA BAJO STOCK (≤ 5)
              </div>
              <div className="text-2xl font-black text-amber-400 mt-1">
                {productosBajoStock.length}
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                Productos por reponer
              </div>
            </div>

            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                UNIDADES VENDIDAS HOY
              </div>
              <div className="text-2xl font-black text-white mt-1">
                {unidadesVendidasHoy}
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">
                Canjes realizados hoy: {canjesHoy}
              </div>
            </div>

            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-zinc-400">
                PUNTOS OTORGADOS HOY
              </div>
              <div className="text-2xl font-black text-sky-400 mt-1">
                +{puntosOtorgadosHoy} pts
              </div>
            </div>
          </div>

          {/* Tabla de Puntos del Gimnasio (con Puntos por publicar en Comunidad configurable) */}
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
                  Configurá cuántos puntos suma cada acción (poné 0 en Comunidad
                  si preferís que publicar no sume puntos).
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
                  Cuota al Día (pts)
                </label>
                <input
                  type="number"
                  min="0"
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
                  min="0"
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
                  min="0"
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
                  min="0"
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
                  Puntos por publicar en Comunidad
                </label>
                <input
                  type="number"
                  min="0"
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

          {/* Cargar Producto con etiquetas claras arriba de cada campo */}
          <form
            onSubmit={handleCrearProducto}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-bold text-white text-base">
              Cargar Producto al Stock (Suplementos, Ropa, Bebidas, Accesorios)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Proteína Whey"
                  value={newProd.name}
                  onChange={(e) =>
                    setNewProd({ ...newProd, name: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Categoría
                </label>
                <select
                  value={newProd.category}
                  onChange={(e) =>
                    setNewProd({ ...newProd, category: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                >
                  {CATEGORIAS_PROD.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Stock inicial (unidades) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  placeholder="10"
                  value={newProd.stock}
                  onChange={(e) =>
                    setNewProd({ ...newProd, stock: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Precio ($) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  placeholder="Ej: 15000"
                  value={newProd.price}
                  onChange={(e) =>
                    setNewProd({ ...newProd, price: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Puntos que suma al comprar
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="10"
                  value={newProd.pointsAwarded}
                  onChange={(e) =>
                    setNewProd({ ...newProd, pointsAwarded: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  ¿Se canjea por puntos?
                </label>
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
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3 text-xs">
              {newProd.isRedeemable && (
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">
                    Puntos necesarios para canje
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ej: 200"
                    value={newProd.redeemCostPoints}
                    onChange={(e) =>
                      setNewProd({
                        ...newProd,
                        redeemCostPoints: e.target.value,
                      })
                    }
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                  />
                </div>
              )}
              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
              >
                + Guardar en Stock
              </button>
            </div>
          </form>

          {/* Lista de Stock Editable + Movimientos del Día */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm">
                Inventario de Productos y Stock (Editables)
              </h3>
              <div className="space-y-2.5">
                {products.map((p) => {
                  const editando = editingProdId === p._id;
                  const stockActual = p.stock ?? 0;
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
                                Nombre del producto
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
                                Stock Disponible (unidades)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={editProdForm.stock}
                                onChange={(e) =>
                                  setEditProdForm({
                                    ...editProdForm,
                                    stock: e.target.value,
                                  })
                                }
                                className="w-full bg-zinc-900 border border-sky-400/50 rounded-lg px-2.5 py-1.5 font-bold text-sky-400 outline-none"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Precio ($)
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
                                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Puntos que suma{" "}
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
                                Puntos para canje{" "}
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
                          <div className="space-y-0.5">
                            <div className="font-bold text-white flex items-center gap-2">
                              <span>{p.name}</span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                  stockActual === 0
                                    ? "bg-red-500/20 text-red-300"
                                    : stockActual <= 5
                                      ? "bg-amber-500/20 text-amber-300"
                                      : "bg-emerald-500/20 text-emerald-300"
                                }`}
                              >
                                Stock: {stockActual} u.
                              </span>
                            </div>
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
                              title="Editar stock, precio o puntos"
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
                Historial de Ventas, Puntos y Canjes
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {transactions.slice(0, 40).map((t) => (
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
                      {t.pointsDelta !== 0 && (
                        <div
                          className={`font-black ${
                            t.pointsDelta > 0
                              ? "text-lime-400"
                              : "text-amber-400"
                          }`}
                        >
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
          PESTAÑA 3: PERSONAL, PERMISOS GRANULARES Y BLANQUEO DE CLAVE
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

            <div className="flex flex-wrap gap-3 text-xs">
              {[
                {
                  key: "canGivePoints",
                  label: "Dar puntos / registrar ventas",
                },
                { key: "canManageStock", label: "Cargar y editar stock" },
                { key: "canRegisterClients", label: "Dar de alta socios" },
                { key: "canCreateRoutines", label: "Armar rutinas" },
              ].map((perm) => (
                <label
                  key={perm.key}
                  className="inline-flex items-center gap-2 bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(newStaff.permissions?.[perm.key])}
                    onChange={(e) =>
                      setNewStaff({
                        ...newStaff,
                        permissions: {
                          ...newStaff.permissions,
                          [perm.key]: e.target.checked,
                        },
                      })
                    }
                  />
                  <span>{perm.label}</span>
                </label>
              ))}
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
              Equipo Activo y Permisos ({empleadosActivos.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {empleadosActivos.map((emp) => (
                <div
                  key={emp._id}
                  className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-white text-sm">
                        {emp.name}
                      </div>
                      <div className="text-xs text-lime-400">
                        {emp.role === "employee"
                          ? "Recepción"
                          : emp.role === "trainer"
                            ? "Profesor"
                            : "Mantenimiento"}{" "}
                        · {emp.email}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetStaffModal(emp);
                          setResetStaffPassword("");
                        }}
                        className="bg-zinc-900 hover:bg-amber-400/15 border border-zinc-700 hover:border-amber-400/50 text-amber-300 text-[11px] font-bold px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                        title="Blanquear contraseña de este integrante"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Blanquear Clave
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEliminarStaff(emp)}
                        className="p-2 rounded-xl text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        title="Dar de baja"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {[
                      { key: "canGivePoints", label: "Puntos/Ventas" },
                      { key: "canManageStock", label: "Stock" },
                      { key: "canRegisterClients", label: "Alta Socios" },
                      { key: "canCreateRoutines", label: "Rutinas" },
                    ].map((perm) => {
                      const activo = Boolean(emp.permissions?.[perm.key]);
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() =>
                            handleTogglePermisoStaff(emp, perm.key)
                          }
                          className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                            activo
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                              : "bg-zinc-900 border-zinc-800 text-zinc-500"
                          }`}
                        >
                          {activo ? "✓ " : "+ "}
                          {perm.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 4: CHAT CG CENTER (1 A 1 PRIVADO)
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
          PESTAÑA 5: CLASES GRUPALES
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
                placeholder="Arancel opcional (ej: $5.000)"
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

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white text-base">
              Clases Activas en el Calendario ({classes.length})
            </h3>

            {classes.length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                No hay clases cargadas todavía.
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
          PESTAÑA 6: EDITAR INICIO (CARTELES ILIMITADOS CON FECHA Y HORA)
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
            {/* GESTIÓN DE 4 ANUNCIOS EN COMUNIDAD */}
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <div>
                <h3 className="font-bold text-white text-sm">
                  Publicidad en Comunidad (4 espacios)
                </h3>
                <p className="text-xs text-zinc-400">
                  Subí hasta 4 imágenes promocionales. Se muestran en el muro
                  como anuncios patrocinados externos.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {[1, 2, 3, 4].map((slot) => {
                  const actual = (siteConfig?.communityAds || []).find(
                    (a) => a.slot === slot,
                  );
                  return (
                    <div
                      key={slot}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-zinc-300">
                          Espacio #{slot}
                        </span>
                        {actual?.imageUrl && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.delete(`/ops/community-ads/${slot}`);
                              notificar(`Anuncio #${slot} quitado`);
                              onRefresh();
                            }}
                            className="text-red-400 hover:underline text-[11px] cursor-pointer"
                          >
                            Quitar
                          </button>
                        )}
                      </div>

                      {actual?.imageUrl ? (
                        <img
                          src={actual.imageUrl}
                          alt={`Espacio ${slot}`}
                          className="w-full h-28 object-cover rounded-lg border border-zinc-800"
                        />
                      ) : (
                        <div className="w-full h-28 rounded-lg border border-dashed border-zinc-800 flex items-center justify-center text-zinc-500 text-[11px]">
                          Sin imagen
                        </div>
                      )}

                      <label className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold py-2 px-3 rounded-lg text-center cursor-pointer block">
                        {actual?.imageUrl ? "Cambiar Imagen" : "+ Subir Imagen"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const fd = new FormData();
                              fd.append("imagen", file);
                              await api.post(`/ops/community-ads/${slot}`, fd);
                              notificar(`¡Anuncio #${slot} actualizado!`);
                              onRefresh();
                            } catch (err) {
                              notificar(
                                err.response?.data?.error ||
                                  "Error al subir anuncio",
                              );
                            }
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs px-5 py-3 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Publicar en el Inicio
            </button>
          </form>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm">
              Carteles Publicados Actualmente (
              {(siteConfig?.publicNotices || []).length})
            </h3>

            {(siteConfig?.publicNotices || []).length === 0 ? (
              <div className="text-xs text-zinc-500 py-4">
                No hay carteles publicados todavía.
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
                Los puntos del desafío se cuentan exclusivamente desde el
                momento en que lo creás hasta su fecha de cierre.
              </p>
              <input
                type="text"
                required
                placeholder="Título (ej: Desafío Verano CG)"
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
                  <option value="weekly">Desafío Semanal</option>
                  <option value="monthly">Desafío Mensual</option>
                  <option value="annual">Desafío Anual</option>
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
                placeholder="Premio (ej: Suplemento + Remera Oficial CG)"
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
                className="bg-zinc-900/85 border border-lime-400/40 rounded-2xl p-4 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">
                      {ch.title}
                    </div>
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
                {(ch.leaderboard || []).length > 0 && (
                  <div className="pt-2 border-t border-zinc-800 text-[11px] text-zinc-300">
                    Líder actual:{" "}
                    <strong className="text-lime-400">
                      {ch.leaderboard[0].name} ({ch.leaderboard[0].points} pts)
                    </strong>
                  </div>
                )}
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
          PESTAÑA 8: COMUNIDAD
         ========================================================= */}
      {tab === "comunidad" && (
        <CommunityFeedPanel
          user={user}
          posts={posts}
          communityAds={siteConfig?.communityAds || []}
          pointsForPost={pointsForm.communityPost}
          annualRankingStarted={rankingAnualIniciado}
          canCreate={true}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}
    </div>
  );
}
