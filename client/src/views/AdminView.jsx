import { useState, useEffect, useMemo } from "react";
import {
  Users,
  UserCheck,
  UserPlus,
  Package,
  ShieldCheck,
  Download,
  MessageCircle,
  Calendar,
  Megaphone,
  Trophy,
  ThumbsUp,
  Search,
  KeyRound,
  Check,
  X,
  Plus,
  Save,
  Pencil,
  Trash2,
  Camera,
  Star,
  ShoppingBag,
  Sparkles,
  Phone,
  Mail,
  Dumbbell,
  ClipboardList,
  Award,
  MessageSquare,
  Play,
  RotateCcw,
  Lock,
  Upload,
  Image as ImageIcon,
  CreditCard,
  AlertTriangle,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import StaffChatPanel from "../components/StaffChatPanel";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import ChangePasswordCard from "../components/ChangePasswordCard";
import MachinesManagerPanel from "../components/MachinesManagerPanel";
import ConfirmModal from "../components/ConfirmModal";
import MachineRoutineBuilder from "../components/MachineRoutineBuilder";
import RoutineEditorModal from "../components/RoutineEditorModal";
import api from "../services/api";

const CATEGORIAS_PROD = [
  { id: "suplementos", label: "Suplementos" },
  { id: "bebidas", label: "Bebidas / Cantina" },
  { id: "indumentaria", label: "Indumentaria / Ropa" },
  { id: "servicios", label: "Servicios" },
  { id: "otro", label: "Otros / Accesorios" },
];

const DIAS_SEMANA = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const ORDEN_DIAS = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

const CLIENTES_POR_PAGINA = 40;

const puedeGestionarRutinas = (user) => {
  if (!user) return false;
  if (["admin", "superadmin"].includes(user.role)) return true;
  return Boolean(user.permissions?.canCreateRoutines);
};

const normalizarTexto = (txt = "") =>
  String(txt)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const ordenarPorNombre = (lista = []) =>
  [...lista].sort((a, b) =>
    String(a.name || "").localeCompare(String(b.name || ""), "es", {
      sensitivity: "base",
    }),
  );

const obtenerPaginasVisibles = (actual, total) => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (actual <= 4) return [1, 2, 3, 4, 5, "...", total];
  if (actual >= total - 3) {
    return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, "...", actual - 1, actual, actual + 1, "...", total];
};

const aMinutos = (hora = "00:00") => {
  const [h, m] = String(hora).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const nombreProfe = (name = "") =>
  `Prof. ${String(name)
    .replace(/^((prof\.?|profe)\s+)+/i, "")
    .trim()}`;

export default function AdminView({
  user,
  siteConfig,
  machines = [],
  classes = [],
  staffUsers = [],
  products = [],
  transactions = [],
  posts = [],
  routines = [],
  staffChatMessages = [],
  challengesData = {},
  feedbackList = [],
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const puedeCrearRutinas = puedeGestionarRutinas(user);
  const [tab, setTab] = useState("socios");
  const [confirmState, setConfirmState] = useState(null);
  const [editingRoutine, setEditingRoutine] = useState(null);

  const [resetStaffModal, setResetStaffModal] = useState(null);
  const [resetStaffPassword, setResetStaffPassword] = useState("");

  // Modal de contraseña para iniciar o reiniciar el Ranking Anual
  const [rankingPassModal, setRankingPassModal] = useState(null); // "start" | "reset" | null
  const [rankingAdminPassword, setRankingAdminPassword] = useState("");
  const [processingRanking, setProcessingRanking] = useState(false);

  // Datos libres del Desafío Anual (nombre, premios y fecha límite)
  const [annualForm, setAnnualForm] = useState({
    title: siteConfig?.annualChallengeTitle || "",
    prize: siteConfig?.annualChallengePrize || "",
    endDate: siteConfig?.annualChallengeEndDate || "",
  });
  const [savingAnnualDetails, setSavingAnnualDetails] = useState(false);

  // Socios
  const [search, setSearch] = useState("");
  const [clientPage, setClientPage] = useState(1);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedProdId, setSelectedProdId] = useState("");
  const [prodQty, setProdQty] = useState(1);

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

  // Puntos
  const [pointsForm, setPointsForm] = useState({
    onTimeRenewal: siteConfig?.pointsConfig?.onTimeRenewal ?? 100,
    googleReview: siteConfig?.pointsConfig?.googleReview ?? 50,
    igStory: siteConfig?.pointsConfig?.igStory ?? 10,
    classBooking: siteConfig?.pointsConfig?.classBooking ?? 15,
    communityPost: siteConfig?.pointsConfig?.communityPost ?? 20,
  });

  useEffect(() => {
    if (siteConfig) {
      setAnnualForm({
        title: siteConfig.annualChallengeTitle || "",
        prize: siteConfig.annualChallengePrize || "",
        endDate: siteConfig.annualChallengeEndDate || "",
      });
    }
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

  // Productos y Servicios
  const [newProd, setNewProd] = useState({
    name: "",
    itemType: "product",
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
    itemType: "product",
    category: "suplementos",
    stock: "0",
    price: "",
    pointsAwarded: "0",
    isRedeemable: false,
    redeemCostPoints: "0",
  });

  // Personal
  const [newStaff, setNewStaff] = useState({
    name: "",
    email: "",
    password: "",
    role: "employee",
    permissions: {
      canGivePoints: true,
      canManageStock: false,
      canRegisterClients: true,
      canCreateRoutines: false,
    },
  });

  // Clases grupales
  const [newClass, setNewClass] = useState({
    title: "",
    dayOfWeek: "Lunes",
    startTime: "18:00",
    trainerId: "",
    maxCapacity: 20,
    price: "",
    recurrenceType: "annual",
    startDate: new Date().toISOString().slice(0, 10),
  });

  const [editingClassId, setEditingClassId] = useState("");
  const [editClassForm, setEditClassForm] = useState({
    title: "",
    dayOfWeek: "Lunes",
    startTime: "18:00",
    trainerId: "",
    maxCapacity: 20,
    price: "",
  });

  // Editar Inicio: Carteles, Planes y Carrusel
  const [newNotice, setNewNotice] = useState({
    type: "sky",
    badge: "",
    title: "",
    subtitle: "",
    price: "",
    eventDate: "",
    eventTime: "",
  });

  const [plansList, setPlansList] = useState([]);
  const [savingPlans, setSavingPlans] = useState(false);
  const [socialForm, setSocialForm] = useState({
    instagramUrl: siteConfig?.instagramUrl || "",
    whatsappNumber: siteConfig?.whatsappNumber || "",
  });
  const [savingSocial, setSavingSocial] = useState(false);
  const [galleryFile, setGalleryFile] = useState(null);
  const [galleryCaption, setGalleryCaption] = useState("");
  const [uploadingGallery, setUploadingGallery] = useState(false);

  useEffect(() => {
    if (siteConfig) {
      setSocialForm({
        instagramUrl: siteConfig.instagramUrl || "",
        whatsappNumber: siteConfig.whatsappNumber || "",
      });
    }
  }, [siteConfig]);

  const handleGuardarRedes = async (e) => {
    e.preventDefault();
    setSavingSocial(true);
    try {
      await api.put("/catalog/public", {
        instagramUrl: socialForm.instagramUrl.trim(),
        whatsappNumber: socialForm.whatsappNumber.trim(),
      });
      notificar("Redes sociales actualizadas");
      onRefresh();
    } catch {
      notificar("No se pudieron guardar las redes");
    } finally {
      setSavingSocial(false);
    }
  };

  useEffect(() => {
    if (Array.isArray(siteConfig?.plans)) {
      setPlansList(
        siteConfig.plans.map((p) => ({
          name: p.name || "",
          price: p.price || "",
          detail: p.detail || p.subtitle || "",
          highlight: Boolean(p.highlight),
        })),
      );
    }
  }, [siteConfig]);

  // Desafíos Semanales y Mensuales (opcionales cuando ella quiera)
  const [newChallenge, setNewChallenge] = useState({
    title: "",
    period: "monthly",
    endDate: "",
    prize: "",
  });

  // Clases siempre ordenadas: Lunes -> Martes -> Miércoles -> Jueves -> Viernes -> Sábado y por hora
  const clasesOrdenadas = useMemo(() => {
    return [...classes].sort((a, b) => {
      const dA = ORDEN_DIAS[normalizarTexto(a.dayOfWeek)] || 99;
      const dB = ORDEN_DIAS[normalizarTexto(b.dayOfWeek)] || 99;
      if (dA !== dB) return dA - dB;
      return aMinutos(a.startTime) - aMinutos(b.startTime);
    });
  }, [classes]);

  const rankingAnualIniciado = Boolean(siteConfig?.annualRankingStarted);
  const hayDesafioActivo = Boolean(challengesData?.hasActiveChallenge);
  const bloquearTablaPuntos = hayDesafioActivo || rankingAnualIniciado;
  const activeChallenges = challengesData?.activeChallenges || [];

  // Alerta automática si el Desafío Anual llegó a su fecha límite o faltan <= 7 días
  const estadoFechaAnual = useMemo(() => {
    if (!rankingAnualIniciado || !annualForm.endDate) return null;
    const hoyStr = new Date().toISOString().slice(0, 10);
    if (hoyStr >= annualForm.endDate) {
      return {
        vencido: true,
        mensaje: `¡El Desafío Anual (${annualForm.title || "Tabla Anual"}) llegó a su fecha límite (${annualForm.endDate.split("-").reverse().join("/")})! Ya podés premiar al ganador, reiniciar a 0 y preparar el siguiente Desafío Anual.`,
      };
    }
    const diffMs =
      new Date(`${annualForm.endDate}T23:59:59`).getTime() - Date.now();
    const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (diasRestantes <= 7) {
      return {
        vencido: false,
        mensaje: `Recordatorio: Faltan ${diasRestantes} día(s) para el cierre del Desafío Anual (${annualForm.endDate.split("-").reverse().join("/")}). Andá preparando el siguiente Desafío Anual.`,
      };
    }
    return null;
  }, [rankingAnualIniciado, annualForm.endDate, annualForm.title]);

  const profesores = useMemo(
    () =>
      ordenarPorNombre(
        staffUsers.filter(
          (u) =>
            u.role === "trainer" || u.permissions?.canCreateRoutines === true,
        ),
      ),
    [staffUsers],
  );

  const empleadosActivos = useMemo(
    () =>
      ordenarPorNombre(
        staffUsers.filter((u) =>
          ["employee", "trainer", "maintenance"].includes(u.role),
        ),
      ),
    [staffUsers],
  );

  const clientesPendientes = useMemo(
    () =>
      ordenarPorNombre(
        staffUsers.filter(
          (u) => u.role === "client" && u.approvalStatus === "pending",
        ),
      ),
    [staffUsers],
  );

  const clientesAprobados = useMemo(
    () =>
      ordenarPorNombre(
        staffUsers.filter(
          (u) => u.role === "client" && u.approvalStatus !== "pending",
        ),
      ),
    [staffUsers],
  );

  const qNorm = normalizarTexto(search);
  const clientesCoincidentes = useMemo(() => {
    if (!qNorm) return clientesAprobados;
    return clientesAprobados.filter(
      (c) =>
        normalizarTexto(c.name).includes(qNorm) ||
        normalizarTexto(c.dni).includes(qNorm) ||
        normalizarTexto(c.phone).includes(qNorm) ||
        normalizarTexto(c.email).includes(qNorm),
    );
  }, [clientesAprobados, qNorm]);

  const totalResultados = clientesCoincidentes.length;
  const totalPaginas = Math.max(
    1,
    Math.ceil(totalResultados / CLIENTES_POR_PAGINA),
  );
  const paginaActual = Math.min(clientPage, totalPaginas);
  const inicioIdx = (paginaActual - 1) * CLIENTES_POR_PAGINA;
  const clientesFiltrados = clientesCoincidentes.slice(
    inicioIdx,
    inicioIdx + CLIENTES_POR_PAGINA,
  );
  const paginasVisibles = obtenerPaginasVisibles(paginaActual, totalPaginas);

  const prodActivoId = selectedProdId || products[0]?._id || "";
  const prodActivo = products.find((p) => p._id === prodActivoId) || null;
  const prodEsCanjeable =
    Boolean(prodActivo) &&
    prodActivo.itemType !== "service" &&
    prodActivo.category !== "servicios" &&
    Boolean(prodActivo.isRedeemable) &&
    (prodActivo.redeemCostPoints || 0) > 0;

  // =========================================================
  // HANDLERS DE SOCIOS
  // =========================================================
  const handleCrearSocio = async (e) => {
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
      notificar("¡Socio dado de alta (Clave inicial = DNI)!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo registrar al socio");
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

  const handleAprobar = async (cliente) => {
    try {
      await api.post(`/ops/clients/${cliente._id}/approve`);
      notificar(`¡Acceso aprobado para ${cliente.name}!`);
      onRefresh();
    } catch {
      notificar("Error al aprobar solicitud");
    }
  };

  const handleRechazar = (cliente) => {
    setConfirmState({
      title: "Rechazar solicitud",
      message: `¿Rechazar la solicitud de ingreso de ${cliente.name}?`,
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

  const handleEliminarSocio = (cliente) => {
    setConfirmState({
      title: "Eliminar socio",
      message: `¿Eliminar definitivamente la cuenta de ${cliente.name}?`,
      confirmText: "Eliminar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/clients/${cliente._id}`);
          notificar("Socio eliminado");
          onRefresh();
        } catch {
          notificar("Error al eliminar socio");
        }
      },
    });
  };

  const handleExportarExcelSocios = async () => {
    try {
      const response = await api.get("/ops/clients/export-excel", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      const fecha = new Date().toISOString().slice(0, 10);
      link.setAttribute(
        "download",
        `Respaldo_Socios_CG_Center_Gym_${fecha}.xlsx`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      notificar("Excel de socios descargado");
    } catch {
      notificar("No se pudo descargar el Excel de socios");
    }
  };

  const handlePromoSocio = async (cliente, promoType) => {
    try {
      const { data } = await api.post(`/ops/clients/${cliente._id}/promo`, {
        promoType,
      });
      notificar(`¡+${data.pointsAwarded} pts acreditados a ${cliente.name}!`);
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al acreditar puntos");
    }
  };

  const handleOperacionProducto = async (cliente, mode) => {
    const prodId = selectedProdId || products[0]?._id;
    if (!prodId) return;
    try {
      await api.post("/ops/transactions", {
        clientId: cliente._id,
        productId: prodId,
        mode,
        quantity: Number(prodQty) || 1,
      });
      setProdQty(1);
      notificar(
        mode === "redeem"
          ? `¡Canje registrado para ${cliente.name}!`
          : `¡Venta y puntos registrados para ${cliente.name}!`,
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo completar");
    }
  };

  // =========================================================
  // HANDLERS DE PUNTOS, RANKING ANUAL Y CATÁLOGO
  // =========================================================
  const handleGuardarDetallesAnuales = async (e) => {
    e.preventDefault();
    setSavingAnnualDetails(true);
    try {
      await api.put("/ops/ranking/annual-details", {
        annualChallengeTitle: annualForm.title,
        annualChallengePrize: annualForm.prize,
        annualChallengeEndDate: annualForm.endDate,
      });
      notificar("Datos y premios del Desafío Anual guardados");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudieron guardar los datos anuales",
      );
    } finally {
      setSavingAnnualDetails(false);
    }
  };

  const handleConfirmarRankingConClave = async (e) => {
    e.preventDefault();
    if (
      !rankingPassModal ||
      !rankingAdminPassword.trim() ||
      processingRanking
    ) {
      return;
    }

    setProcessingRanking(true);
    try {
      if (rankingPassModal === "start") {
        await api.post("/ops/ranking/start", {
          password: rankingAdminPassword,
          annualChallengeTitle: annualForm.title,
          annualChallengePrize: annualForm.prize,
          annualChallengeEndDate: annualForm.endDate,
        });
        notificar("¡Desafío Anual iniciado desde 0!");
      } else {
        await api.post("/ops/ranking/reset", {
          password: rankingAdminPassword,
        });
        notificar("Ranking Anual reiniciado a 0 y en pausa");
      }
      setRankingPassModal(null);
      setRankingAdminPassword("");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error ||
          "Contraseña incorrecta o error al procesar",
      );
    } finally {
      setProcessingRanking(false);
    }
  };

  const handleGuardarPuntos = async (e) => {
    e.preventDefault();
    try {
      await api.put("/ops/points-config", {
        onTimeRenewal: Number(pointsForm.onTimeRenewal) || 0,
        googleReview: Number(pointsForm.googleReview) || 0,
        igStory: Number(pointsForm.igStory) || 0,
        classBooking: Number(pointsForm.classBooking) || 0,
        communityPost: Number(pointsForm.communityPost) || 0,
      });
      notificar("Valores de puntos actualizados");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudieron guardar los puntos",
      );
    }
  };

  const handleCrearProducto = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/products", newProd);
      setNewProd({
        name: "",
        itemType: "product",
        category: "suplementos",
        stock: "10",
        price: "",
        pointsAwarded: "10",
        isRedeemable: false,
        redeemCostPoints: "0",
      });
      notificar(
        newProd.itemType === "service"
          ? "Servicio agregado al catálogo"
          : "Producto agregado al inventario",
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo guardar el ítem");
    }
  };

  const abrirEdicionProducto = (p) => {
    setEditingProdId(p._id);
    setEditProdForm({
      name: p.name,
      itemType: p.itemType || "product",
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
      notificar("Ítem actualizado");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al actualizar ítem");
    }
  };

  const handleEliminarProducto = async (id) => {
    try {
      await api.delete(`/ops/products/${id}`);
      notificar("Ítem eliminado del catálogo");
      onRefresh();
    } catch {
      notificar("Error al eliminar ítem");
    }
  };

  // =========================================================
  // HANDLERS DE PERSONAL, CLASES, EDITAR INICIO Y DESAFÍOS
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
          canManageStock: false,
          canRegisterClients: true,
          canCreateRoutines: false,
        },
      });
      notificar("Integrante del equipo creado");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al crear integrante");
    }
  };

  const handleTogglePermisoStaff = async (emp, permKey) => {
    try {
      const updated = {
        ...(emp.permissions || {}),
        [permKey]: !emp.permissions?.[permKey],
      };
      await api.put(`/ops/staff/${emp._id}`, {
        permissions: updated,
      });
      notificar("Permisos actualizados");
      onRefresh();
    } catch {
      notificar("Error al actualizar permisos");
    }
  };

  const handleBlanquearClaveStaff = async (e) => {
    e.preventDefault();
    if (!resetStaffModal || resetStaffPassword.trim().length < 4) {
      notificar("Ingresá una contraseña de al menos 4 caracteres");
      return;
    }
    try {
      await api.put(`/ops/staff/${resetStaffModal._id}/password`, {
        newPassword: resetStaffPassword.trim(),
      });
      setResetStaffModal(null);
      setResetStaffPassword("");
      notificar("¡Contraseña actualizada!");
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo cambiar la clave");
    }
  };

  const handleEliminarStaff = (emp) => {
    setConfirmState({
      title: "Dar de baja integrante",
      message: `¿Dar de baja a ${emp.name} del equipo?`,
      confirmText: "Dar de baja",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/staff/${emp._id}`);
          notificar("Integrante eliminado");
          onRefresh();
        } catch {
          notificar("Error al eliminar integrante");
        }
      },
    });
  };

  const handleCrearClase = async (e) => {
    e.preventDefault();
    try {
      await api.post("/classes", {
        ...newClass,
        trainer: newClass.trainerId || null,
        maxCapacity: Number(newClass.maxCapacity) || 20,
      });
      setNewClass({
        title: "",
        dayOfWeek: "Lunes",
        startTime: "18:00",
        trainerId: "",
        maxCapacity: 20,
        price: "",
        recurrenceType: "annual",
        startDate: new Date().toISOString().slice(0, 10),
      });
      notificar("Clase agregada en orden semanal");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo crear la clase");
    }
  };

  const abrirEdicionClase = (cls) => {
    setEditingClassId(cls._id);
    setEditClassForm({
      title: cls.title,
      dayOfWeek: cls.dayOfWeek,
      startTime: cls.startTime,
      trainerId: cls.trainer?._id || cls.trainer || "",
      maxCapacity: cls.maxCapacity || 20,
      price: cls.price || "",
    });
  };

  const handleGuardarEdicionClase = async (classId) => {
    try {
      await api.put(`/classes/${classId}`, {
        ...editClassForm,
        trainer: editClassForm.trainerId || null,
        maxCapacity: Number(editClassForm.maxCapacity) || 20,
      });
      setEditingClassId("");
      notificar("Clase actualizada");
      onRefresh();
    } catch {
      notificar("Error al actualizar clase");
    }
  };

  const handleEliminarClase = (cls) => {
    setConfirmState({
      title: "Eliminar clase",
      message: `¿Eliminar ${cls.title} (${cls.dayOfWeek} ${cls.startTime} hs)?`,
      confirmText: "Eliminar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/classes/${cls._id}`);
          notificar("Clase eliminada");
          onRefresh();
        } catch {
          notificar("Error al eliminar clase");
        }
      },
    });
  };

  // =========================================================
  // HANDLERS DE RUTINAS
  // =========================================================
  const handleGuardarRutina = async (payload) => {
    try {
      await api.post("/routines", payload);
      notificar("¡Rutina asignada al socio!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo guardar la rutina");
    }
  };

  const handleDeleteRoutine = (rut) => {
    setConfirmState({
      title: "Eliminar rutina",
      message: `¿Querés eliminar "${rut.title}"?`,
      confirmText: "Eliminar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/routines/${rut._id}`);
          notificar("Rutina eliminada");
          onRefresh();
        } catch (err) {
          notificar(
            err.response?.data?.error || "No se pudo eliminar la rutina",
          );
        }
      },
    });
  };

  // Planes y Abonos del Inicio
  const handleAgregarPlan = () => {
    setPlansList((prev) => [
      ...prev,
      { name: "", price: "$", detail: "", highlight: false },
    ]);
  };

  const handleActualizarPlan = (idx, field, value) => {
    setPlansList((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
    );
  };

  const handleEliminarPlan = (idx) => {
    setPlansList((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGuardarPlanes = async (e) => {
    e.preventDefault();
    const validos = plansList.filter((p) => p.name.trim() && p.price.trim());
    setSavingPlans(true);
    try {
      await api.put("/catalog/public", { plans: validos });
      notificar("¡Planes y precios del Inicio actualizados!");
      onRefresh();
    } catch {
      notificar("No se pudieron guardar los planes");
    } finally {
      setSavingPlans(false);
    }
  };

  // Carrusel de Imágenes del Inicio
  const handleAgregarFotoCarrusel = async (e) => {
    e.preventDefault();
    if (!galleryFile) {
      notificar("Seleccioná una imagen primero");
      return;
    }
    setUploadingGallery(true);
    try {
      const fd = new FormData();
      fd.append("imagen", galleryFile);
      fd.append("caption", galleryCaption.trim());
      await api.post("/ops/super/gallery", fd);
      setGalleryFile(null);
      setGalleryCaption("");
      notificar("¡Imagen agregada al carrusel del Inicio!");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo subir la foto al carrusel",
      );
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleEliminarFotoCarrusel = (photoId) => {
    setConfirmState({
      title: "Eliminar imagen del carrusel",
      message: "¿Quitar esta imagen del carrusel de portada?",
      confirmText: "Eliminar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/super/gallery/${photoId}`);
          notificar("Imagen eliminada del carrusel");
          onRefresh();
        } catch {
          notificar("Error al eliminar la imagen");
        }
      },
    });
  };

  // Carteles del Inicio
  const handlePublicarCartel = async (e) => {
    e.preventDefault();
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
      notificar("Cartel publicado en el Inicio");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo publicar el cartel");
    }
  };

  const handleEliminarCartel = async (noticeId) => {
    try {
      await api.delete(`/catalog/public/notices/${noticeId}`);
      notificar("Cartel eliminado");
      onRefresh();
    } catch {
      notificar("Error al eliminar cartel");
    }
  };

  const handleCrearDesafio = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/challenges", newChallenge);
      setNewChallenge({
        title: "",
        period: "monthly",
        endDate: "",
        prize: "",
      });
      notificar("¡Desafío iniciado!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo iniciar el desafío");
    }
  };

  const handleCerrarDesafio = (ch) => {
    setConfirmState({
      title: "Cerrar desafío y premiar",
      message: `¿Cerrar "${ch.title}" y proclamar ganador al #1 del ranking?`,
      confirmText: "Cerrar y Premiar",
      variant: "primary",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.post(`/ops/challenges/${ch._id}/finalize`);
          notificar("¡Desafío cerrado y premio asignado!");
          onRefresh();
        } catch {
          notificar("Error al cerrar desafío");
        }
      },
    });
  };

  const renderFormularioYGrillaClases = () => (
    <div className="space-y-5">
      <form
        onSubmit={handleCrearClase}
        className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
      >
        <h3 className="font-bold text-white text-base">
          Agregar Nueva Clase Grupal
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <input
            type="text"
            required
            placeholder="Nombre (ej: Funcional, Stretching...)"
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
            className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none font-bold text-lime-400"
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
                {nombreProfe(p.name)}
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

      {/* Grilla ordenada estrictamente: Lunes -> Martes -> Miércoles -> Jueves -> Viernes -> Sábado */}
      <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-base">
            Clases Grupales en Orden Semanal ({clasesOrdenadas.length})
          </h3>
          <span className="text-[11px] text-zinc-400">
            Ordenadas de Lunes a Sábado por horario
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {DIAS_SEMANA.map((dia) => {
            const clasesDelDia = clasesOrdenadas.filter(
              (c) => normalizarTexto(c.dayOfWeek) === normalizarTexto(dia),
            );

            return (
              <div
                key={dia}
                className="bg-zinc-950/90 border border-zinc-800 rounded-2xl overflow-hidden"
              >
                <div className="bg-zinc-900 border-b border-zinc-800 px-3.5 py-2 flex items-center justify-between">
                  <span className="font-black text-xs uppercase tracking-wider text-lime-400">
                    {dia}
                  </span>
                  <span className="text-[11px] font-bold text-zinc-400">
                    {clasesDelDia.length}{" "}
                    {clasesDelDia.length === 1 ? "clase" : "clases"}
                  </span>
                </div>

                <div className="p-3 space-y-2.5">
                  {clasesDelDia.length === 0 ? (
                    <div className="text-[11px] text-zinc-500 text-center py-4">
                      Sin clases grupales este día
                    </div>
                  ) : (
                    clasesDelDia.map((cls) => {
                      const editando = editingClassId === cls._id;

                      return (
                        <div
                          key={cls._id}
                          className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3"
                        >
                          {editando ? (
                            <div className="space-y-2 text-xs">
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
                                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-white outline-none"
                              />
                              <div className="grid grid-cols-2 gap-1.5">
                                <select
                                  value={editClassForm.dayOfWeek}
                                  onChange={(e) =>
                                    setEditClassForm({
                                      ...editClassForm,
                                      dayOfWeek: e.target.value,
                                    })
                                  }
                                  className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 outline-none"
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
                                  className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 outline-none"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-1.5">
                                <select
                                  value={editClassForm.trainerId}
                                  onChange={(e) =>
                                    setEditClassForm({
                                      ...editClassForm,
                                      trainerId: e.target.value,
                                    })
                                  }
                                  className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 outline-none"
                                >
                                  <option value="">Staff CG</option>
                                  {profesores.map((p) => (
                                    <option key={p._id} value={p._id}>
                                      {nombreProfe(p.name)}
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
                                  className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 outline-none"
                                />
                              </div>

                              <input
                                type="text"
                                value={editClassForm.price}
                                onChange={(e) =>
                                  setEditClassForm({
                                    ...editClassForm,
                                    price: e.target.value,
                                  })
                                }
                                placeholder="Arancel opcional"
                                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                              />

                              <div className="flex justify-end gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingClassId("")}
                                  className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleGuardarEdicionClase(cls._id)
                                  }
                                  className="px-3 py-1 rounded-lg bg-lime-400 text-zinc-950 font-bold cursor-pointer"
                                >
                                  Guardar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-0.5">
                                <div className="text-xs font-black text-lime-400">
                                  {cls.startTime} hs
                                </div>
                                <div className="font-bold text-white text-sm">
                                  {cls.title}
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                  Profe: {cls.trainer?.name || "Staff CG"} ·
                                  Cupo: {cls.maxCapacity}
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
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEliminarClase(cls)}
                                  className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                  title="Eliminar clase"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const TABS = [
    { id: "socios", label: "Socios", icon: Users },
    { id: "puntos", label: "Puntos & Stock", icon: Package },
    { id: "personal", label: "Personal", icon: ShieldCheck },
    { id: "maquinas", label: "Máquinas", icon: Dumbbell },
    ...(puedeCrearRutinas
      ? [{ id: "rutinas", label: "Rutinas", icon: ClipboardList }]
      : []),
    { id: "clave", label: "Mi Clave", icon: KeyRound },
    { id: "chat", label: "Chat Interno", icon: MessageCircle },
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

      <RoutineEditorModal
        routine={editingRoutine}
        onClose={() => setEditingRoutine(null)}
        onSaved={() => onRefresh()}
        notificar={notificar}
      />

      {/* Modal con contraseña para Iniciar o Reiniciar la Tabla Anual */}
      {rankingPassModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmarRankingConClave}
            className="bg-zinc-900 border border-lime-400/50 rounded-3xl p-5 w-full max-w-md space-y-4 text-xs"
          >
            <div className="font-black text-white text-base">
              {rankingPassModal === "start"
                ? "Iniciar Desafío Anual desde 0"
                : "Reiniciar y Pausar Tabla Anual a 0"}
            </div>
            <p className="text-zinc-300 leading-relaxed">
              {rankingPassModal === "start"
                ? "Se guardará un respaldo del estado actual, los puntos de todos los socios arrancarán desde 0 y comenzarán a sumar para el Desafío Anual."
                : "Se guardará una copia de seguridad automática de la tabla actual y todos los puntos volverán a 0 en pausa para preparar el siguiente Desafío Anual."}
            </p>
            <div>
              <label className="block text-zinc-400 mb-1 font-bold">
                Contraseña de Administración *
              </label>
              <input
                type="password"
                required
                autoFocus
                placeholder="Ingresá tu contraseña para confirmar"
                value={rankingAdminPassword}
                onChange={(e) => setRankingAdminPassword(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRankingPassModal(null);
                  setRankingAdminPassword("");
                }}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 text-zinc-300 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={processingRanking || !rankingAdminPassword.trim()}
                className={`px-4 py-2 rounded-xl font-black cursor-pointer disabled:opacity-50 ${
                  rankingPassModal === "start"
                    ? "bg-lime-400 text-zinc-950"
                    : "bg-red-500 text-white"
                }`}
              >
                {processingRanking
                  ? "Procesando..."
                  : rankingPassModal === "start"
                    ? "Confirmar e Iniciar"
                    : "Confirmar Reinicio"}
              </button>
            </div>
          </form>
        </div>
      )}

      {resetStaffModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleBlanquearClaveStaff}
            className="bg-zinc-900 border border-amber-400/50 rounded-3xl p-5 w-full max-w-sm space-y-4 text-xs"
          >
            <div className="font-black text-white text-base">
              Blanquear Clave · {resetStaffModal.name}
            </div>
            <input
              type="text"
              required
              placeholder="Nueva contraseña (mín. 4 caracteres)"
              value={resetStaffPassword}
              onChange={(e) => setResetStaffPassword(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetStaffModal(null)}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 text-zinc-300 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black cursor-pointer"
              >
                Guardar Clave
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase text-lime-400">
            Administración General · CG Center Gym
          </div>
          <h2 className="text-xl font-black text-white mt-0.5">
            Hola, {user.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl text-zinc-300">
            Socios activos:{" "}
            <strong className="text-lime-400">
              {clientesAprobados.length}
            </strong>
          </span>
          {clientesPendientes.length > 0 && (
            <span className="bg-amber-500/20 border border-amber-400/50 px-3 py-2 rounded-xl text-amber-300 font-bold">
              {clientesPendientes.length} solicitudes pendientes
            </span>
          )}
        </div>
      </div>

      {/* Alerta automática cuando el Desafío Anual vence o está por vencer */}
      {estadoFechaAnual && (
        <div
          className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 text-xs ${
            estadoFechaAnual.vencido
              ? "bg-amber-500/15 border-amber-400 text-amber-200"
              : "bg-sky-500/15 border-sky-400/60 text-sky-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span className="font-semibold">{estadoFechaAnual.mensaje}</span>
          </div>
          <button
            type="button"
            onClick={() => setTab("puntos")}
            className="bg-amber-400 text-zinc-950 font-black px-3.5 py-2 rounded-xl cursor-pointer shrink-0"
          >
            Ir a Tabla Anual
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =========================================================
          PESTAÑA 1: SOCIOS
         ========================================================= */}
      {tab === "socios" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleExportarExcelSocios}
              className="bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-300 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Descargar Excel de Socios
            </button>
          </div>
          {clientesPendientes.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-400/50 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-amber-300">
                Solicitudes pendientes de aprobación (
                {clientesPendientes.length})
              </div>
              {clientesPendientes.map((sol) => (
                <div
                  key={sol._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <strong className="text-white">{sol.name}</strong> · DNI:{" "}
                    {sol.dni}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleAprobar(sol)}
                      className="bg-lime-400 text-zinc-950 font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRechazar(sol)}
                      className="p-1.5 text-zinc-400 hover:text-red-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleCrearSocio}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
          >
            <div className="font-bold text-white text-sm flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-lime-400" /> Dar de Alta Nuevo
              Socio (Clave inicial = DNI)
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
                placeholder="DNI *"
                value={newClientForm.dni}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, dni: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
              />
              <input
                type="text"
                placeholder="Teléfono (opc.)"
                value={newClientForm.phone}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, phone: e.target.value })
                }
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
              />
              <input
                type="email"
                placeholder="Correo (opc.)"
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
              >
                <option value="">Profesor asignado (opc.)</option>
                {profesores.map((pr) => (
                  <option key={pr._id} value={pr._id}>
                    {nombreProfe(pr.name)}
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

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-1.5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setClientPage(1);
                }}
                placeholder="Buscar socio por DNI, apellido, nombre, teléfono o correo..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs outline-none"
              />
            </div>
            <div className="text-[11px] text-zinc-500 pl-1 flex flex-wrap items-center justify-between gap-2">
              <span>
                {totalResultados === 0
                  ? "Sin socios que coincidan con la búsqueda."
                  : `Mostrando ${inicioIdx + 1}–${Math.min(
                      inicioIdx + CLIENTES_POR_PAGINA,
                      totalResultados,
                    )} de ${totalResultados} socios${
                      qNorm ? " encontrados" : ""
                    }`}
              </span>
              {totalPaginas > 1 && (
                <span>
                  Página {paginaActual} de {totalPaginas}
                </span>
              )}
            </div>
          </div>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 divide-y divide-zinc-800">
            {clientesFiltrados.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                No se encontraron socios.
              </div>
            ) : (
              clientesFiltrados.map((c) => {
                const abierto = selectedClientId === c._id;
                const editando = editingClientId === c._id;

                return (
                  <div key={c._id} className="py-3 space-y-3">
                    {editando ? (
                      <div className="bg-zinc-950 border border-lime-400/40 rounded-2xl p-3 space-y-2 text-xs">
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
                            placeholder="Nombre"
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
                            placeholder="Correo"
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
                                {nombreProfe(pr.name)}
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
                            Guardar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-bold text-white flex flex-wrap items-center gap-2">
                            <span>{c.name}</span>
                            <span className="text-[11px] text-lime-400 font-black">
                              Anual: {c.points?.annual ?? 0} pts
                            </span>
                            <span className="text-[11px] text-sky-300 font-bold">
                              · Canje: {c.points?.redeemable ?? 0} pts
                            </span>
                            {c.assignedTrainer?.name && (
                              <span className="text-[11px] text-purple-300 inline-flex items-center gap-1">
                                <Dumbbell className="w-3 h-3" />{" "}
                                {nombreProfe(c.assignedTrainer.name)}
                              </span>
                            )}
                          </div>
                          <div className="text-zinc-400 flex flex-wrap items-center gap-3">
                            <span>DNI: {c.dni || "S/D"}</span>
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

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedClientId(abierto ? "" : c._id);
                              setProdQty(1);
                              if (!selectedProdId && products[0]) {
                                setSelectedProdId(products[0]._id);
                              }
                            }}
                            className="bg-lime-400 text-zinc-950 font-black px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {abierto ? "Cerrar" : "+ Puntos / Venta"}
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
                            onClick={async () => {
                              try {
                                await api.post(
                                  `/ops/clients/${c._id}/reset-password-dni`,
                                );
                                notificar("Clave restablecida al DNI");
                              } catch {
                                notificar("Error al restablecer clave");
                              }
                            }}
                            className="bg-zinc-950 border border-zinc-800 text-zinc-300 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> Clave = DNI
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEliminarSocio(c)}
                            className="p-1.5 rounded-xl text-zinc-500 hover:text-red-400 cursor-pointer"
                            title="Eliminar socio"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {abierto && (
                      <div className="bg-zinc-950 border border-lime-400/40 rounded-2xl p-3.5 grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                        <div className="space-y-2">
                          <div className="font-bold text-white">
                            Bonos Rápidos para {c.name}:
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handlePromoSocio(c, "on_time_renewal")
                              }
                              className="bg-zinc-900 border border-lime-400/40 text-lime-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" /> Cuota al Día
                              (+
                              {siteConfig?.pointsConfig?.onTimeRenewal ??
                                100}{" "}
                              pts)
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePromoSocio(c, "ig_story")}
                              className="bg-zinc-900 border border-pink-500/40 text-pink-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5" /> Historia IG (+
                              {siteConfig?.pointsConfig?.igStory ?? 10} pts)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handlePromoSocio(c, "google_review")
                              }
                              className="bg-zinc-900 border border-amber-400/40 text-amber-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Star className="w-3.5 h-3.5" /> Reseña Google (+
                              {siteConfig?.pointsConfig?.googleReview ??
                                50}{" "}
                              pts)
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            <ShoppingBag className="w-3.5 h-3.5 text-lime-400" />{" "}
                            Registrar Venta o Canje:
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <select
                              value={prodActivoId}
                              onChange={(e) =>
                                setSelectedProdId(e.target.value)
                              }
                              className="flex-1 min-w-[150px] bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs outline-none"
                            >
                              {products.map((p) => {
                                const esServ =
                                  p.itemType === "service" ||
                                  p.category === "servicios";
                                return (
                                  <option key={p._id} value={p._id}>
                                    {esServ ? "[Servicio] " : ""}
                                    {p.name} (
                                    {esServ
                                      ? `$${p.price.toLocaleString("es-AR")}`
                                      : `Stock: ${p.stock ?? 0} · +${p.pointsAwarded} pts`}
                                    )
                                  </option>
                                );
                              })}
                            </select>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              value={prodQty}
                              onChange={(e) => setProdQty(e.target.value)}
                              className="w-14 bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-2 text-center font-bold outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleOperacionProducto(c, "buy")}
                              className="bg-lime-400 text-zinc-950 font-bold px-3 py-2 rounded-xl cursor-pointer"
                            >
                              Venta (+pts)
                            </button>
                            {prodEsCanjeable && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOperacionProducto(c, "redeem")
                                }
                                className="bg-zinc-800 text-amber-300 font-bold px-3 py-2 rounded-xl cursor-pointer"
                              >
                                Canjear ({prodActivo.redeemCostPoints} pts)
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {totalPaginas > 1 && (
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={paginaActual <= 1}
                onClick={() => setClientPage((p) => Math.max(1, p - 1))}
                className="bg-zinc-950 border border-zinc-800 hover:border-lime-400 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-200 font-bold px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Anterior
              </button>

              <div className="flex flex-wrap items-center justify-center gap-1">
                {paginasVisibles.map((item, idx) =>
                  item === "..." ? (
                    <span key={`dots-${idx}`} className="px-2 text-zinc-500">
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setClientPage(item)}
                      className={`min-w-[32px] h-8 px-2 rounded-xl font-bold cursor-pointer ${
                        item === paginaActual
                          ? "bg-lime-400 text-zinc-950"
                          : "bg-zinc-950 border border-zinc-800 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>

              <button
                type="button"
                disabled={paginaActual >= totalPaginas}
                onClick={() =>
                  setClientPage((p) => Math.min(totalPaginas, p + 1))
                }
                className="bg-zinc-950 border border-zinc-800 hover:border-lime-400 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-200 font-bold px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 2: PUNTOS & STOCK (INCLUYE DESAFÍO ANUAL Y SUS PREMIOS)
         ========================================================= */}
      {tab === "puntos" && (
        <div className="space-y-6">
          {/* BLOQUE DEL DESAFÍO ANUAL (NOMBRE, PREMIOS, FECHA LÍMITE E INICIO/REINICIO) */}
          <form
            onSubmit={handleGuardarDetallesAnuales}
            className="bg-zinc-900/90 border border-lime-400/40 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-black uppercase text-lime-400 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" /> Desafío Anual · Tabla
                  General Acumulativa
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {rankingAnualIniciado
                    ? "ACTIVA — Todo lo que sumen los socios (incluido en desafíos semanales/mensuales) se sigue acumulando acá hasta su cierre."
                    : "EN PAUSA — Completá el nombre, premios y fecha límite, y luego dale al OK para arrancar desde 0."}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRankingAdminPassword("");
                  setRankingPassModal(rankingAnualIniciado ? "reset" : "start");
                }}
                className={`font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  rankingAnualIniciado
                    ? "bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-300"
                    : "bg-lime-400 hover:bg-lime-300 text-zinc-950"
                }`}
              >
                {rankingAnualIniciado ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" /> Reiniciar y Pausar a 0
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> Dar el OK e Iniciar Ranking
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1">
              <div className="lg:col-span-1">
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Nombre del Desafío Anual
                </label>
                <input
                  type="text"
                  placeholder="Ej: Copa Anual CG Center 2026"
                  value={annualForm.title}
                  onChange={(e) =>
                    setAnnualForm({ ...annualForm, title: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3 py-2.5 text-white outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Premios del Desafío Anual (visible para todos los socios)
                </label>
                <input
                  type="text"
                  placeholder="Ej: 1° Puesto: 1 Año Gratis · 2° Puesto: 6 Meses · 3° Puesto: Kit Suplementos"
                  value={annualForm.prize}
                  onChange={(e) =>
                    setAnnualForm({ ...annualForm, prize: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3 py-2.5 text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Fecha límite del Desafío Anual
                </label>
                <input
                  type="date"
                  value={annualForm.endDate}
                  onChange={(e) =>
                    setAnnualForm({ ...annualForm, endDate: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3 py-2.5 text-white outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">
                Podés editar el nombre, los premios o la fecha límite libremente
                cuando quieras.
              </span>
              <button
                type="submit"
                disabled={savingAnnualDetails}
                className="bg-zinc-950 hover:bg-zinc-800 border border-lime-400/50 text-lime-300 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingAnnualDetails
                  ? "Guardando..."
                  : "Guardar Nombre y Premios Anuales"}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleGuardarPuntos}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-white text-base">
                Configuración de Puntos por Actividad
              </h3>
              {bloquearTablaPuntos && (
                <span className="text-[11px] font-bold bg-amber-500/15 border border-amber-400/40 text-amber-300 px-3 py-1 rounded-full inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Bloqueado mientras haya un
                  desafío o el Ranking Anual activos
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Cuota al Día (pts)
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={bloquearTablaPuntos}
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
                  Reseña 5★ Google (pts)
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={bloquearTablaPuntos}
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
                  Historia Instagram (pts)
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={bloquearTablaPuntos}
                  value={pointsForm.igStory}
                  onChange={(e) =>
                    setPointsForm({ ...pointsForm, igStory: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 disabled:opacity-50 rounded-xl px-3 py-2 font-bold text-lime-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Reserva de Clase (pts)
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={bloquearTablaPuntos}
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
                  Publicación en Comunidad (pts)
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={bloquearTablaPuntos}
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
            {!bloquearTablaPuntos && (
              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Guardar Valores de Puntos
              </button>
            )}
          </form>

          <form
            onSubmit={handleCrearProducto}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-bold text-white text-base">
              Cargar Producto o Servicio al Catálogo
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Tipo de ítem
                </label>
                <select
                  value={newProd.itemType}
                  onChange={(e) => {
                    const tipo = e.target.value;
                    setNewProd({
                      ...newProd,
                      itemType: tipo,
                      category:
                        tipo === "service" ? "servicios" : "suplementos",
                    });
                  }}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                >
                  <option value="product">Producto (con stock)</option>
                  <option value="service">
                    Servicio (Nutrición, Masajes...)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">
                  Nombre *
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    newProd.itemType === "service"
                      ? "Ej: Consulta Nutricional"
                      : "Ej: Proteína Whey"
                  }
                  value={newProd.name}
                  onChange={(e) =>
                    setNewProd({ ...newProd, name: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              {newProd.itemType === "product" && (
                <>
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
                      {CATEGORIAS_PROD.filter((c) => c.id !== "servicios").map(
                        (cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ),
                      )}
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
                </>
              )}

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

              {newProd.itemType === "product" && (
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
              )}
            </div>

            {newProd.itemType === "product" && (
              <div className="flex flex-wrap items-end gap-3 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">
                    ¿Se canjea por puntos?
                  </label>
                  <label className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newProd.isRedeemable}
                      onChange={(e) =>
                        setNewProd({
                          ...newProd,
                          isRedeemable: e.target.checked,
                        })
                      }
                    />
                    <span>
                      Canjeable ({newProd.isRedeemable ? "Sí" : "No"})
                    </span>
                  </label>
                </div>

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
              </div>
            )}

            <button
              type="submit"
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
            >
              + Guardar en Catálogo
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm">
                Inventario de Productos y Servicios (Editables)
              </h3>
              <div className="space-y-2.5">
                {products.map((p) => {
                  const editando = editingProdId === p._id;
                  const esServicio =
                    p.itemType === "service" || p.category === "servicios";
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
                                Tipo
                              </label>
                              <select
                                value={editProdForm.itemType}
                                onChange={(e) => {
                                  const tipo = e.target.value;
                                  setEditProdForm({
                                    ...editProdForm,
                                    itemType: tipo,
                                    category:
                                      tipo === "service"
                                        ? "servicios"
                                        : editProdForm.category === "servicios"
                                          ? "suplementos"
                                          : editProdForm.category,
                                  });
                                }}
                                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                              >
                                <option value="product">Producto</option>
                                <option value="service">Servicio</option>
                              </select>
                            </div>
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
                          </div>

                          <div className="grid grid-cols-2 gap-2">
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

                            {editProdForm.itemType === "product" && (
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
                            )}
                          </div>

                          {editProdForm.itemType === "product" && (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] text-zinc-400 mb-0.5">
                                  Puntos que suma{" "}
                                  {bloquearTablaPuntos ? "(Bloqueado)" : ""}
                                </label>
                                <input
                                  type="number"
                                  disabled={bloquearTablaPuntos}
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
                                  {bloquearTablaPuntos ? "(Bloqueado)" : ""}
                                </label>
                                <input
                                  type="number"
                                  disabled={bloquearTablaPuntos}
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
                          )}

                          <div className="flex items-center justify-between pt-1">
                            {editProdForm.itemType === "product" ? (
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
                            ) : (
                              <span className="text-[11px] text-sky-400">
                                Servicio del gimnasio
                              </span>
                            )}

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
                              {esServicio ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-sky-500/20 text-sky-300">
                                  SERVICIO
                                </span>
                              ) : (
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
                              )}
                            </div>
                            <div className="text-lime-400">
                              ${p.price.toLocaleString("es-AR")}
                              {!esServicio && (
                                <>
                                  {" "}
                                  · Suma {p.pointsAwarded} pts
                                  {p.isRedeemable
                                    ? ` · Canje: ${p.redeemCostPoints} pts`
                                    : ""}
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => abrirEdicionProducto(p)}
                              className="p-1.5 rounded-lg text-sky-400 hover:bg-sky-500/10 cursor-pointer"
                              title="Editar"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminarProducto(p._id)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 cursor-pointer"
                              title="Eliminar"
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
          PESTAÑA 3: PERSONAL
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
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Blanquear Clave
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEliminarStaff(emp)}
                        className="p-2 rounded-xl text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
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
          PESTAÑA 4: MÁQUINAS
         ========================================================= */}
      {tab === "maquinas" && (
        <MachinesManagerPanel
          machines={machines}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
          accent="lime"
        />
      )}

      {/* =========================================================
          PESTAÑA 5: RUTINAS (ARMAR, EDITAR Y ELIMINAR)
         ========================================================= */}
      {tab === "rutinas" && puedeCrearRutinas && (
        <div className="space-y-6">
          <MachineRoutineBuilder
            machines={machines}
            students={clientesAprobados}
            isClientSelf={false}
            onSaveRoutine={handleGuardarRutina}
            onPreviewImage={onPreviewImage}
          />

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white text-base">
              Rutinas Cargadas ({routines.length})
            </h3>
            {routines.length === 0 ? (
              <div className="text-xs text-zinc-500">
                Todavía no hay rutinas cargadas.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {routines.map((rut) => (
                  <div
                    key={rut._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-lime-400">
                          Socio: {rut.client?.name || "Alumno"}
                          {rut.trainer?.name
                            ? ` · Armada por: ${nombreProfe(rut.trainer.name)}`
                            : ""}
                        </div>
                        <div className="font-bold text-white text-sm">
                          {rut.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingRoutine(rut)}
                          className="p-1.5 text-sky-400 hover:bg-sky-500/10 rounded-lg cursor-pointer"
                          title="Editar rutina"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRoutine(rut)}
                          className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                          title="Eliminar rutina"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] text-zinc-400">
                      {(rut.exercises || []).length} ejercicio(s)
                    </div>

                    {(rut.exercises || []).length > 0 && (
                      <div className="space-y-1.5">
                        {rut.exercises.map((ex, idx) => (
                          <div
                            key={ex._id || idx}
                            className="flex items-center justify-between gap-2 bg-zinc-900/90 rounded-xl px-2.5 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {ex.machineImage?.url && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPreviewImage?.({
                                      url: ex.machineImage.url,
                                      title: ex.name,
                                    })
                                  }
                                  className="relative w-9 h-9 rounded-lg overflow-hidden shrink-0 cursor-pointer group"
                                >
                                  <img
                                    src={ex.machineImage.url}
                                    alt={ex.name}
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white">
                                    <Eye className="w-3 h-3" />
                                  </span>
                                </button>
                              )}
                              <span className="font-semibold text-zinc-200 truncate">
                                {ex.name}
                              </span>
                            </div>
                            <span className="text-lime-400 font-bold shrink-0">
                              {ex.sets}x{ex.reps}
                              {ex.weight ? ` · ${ex.weight}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 6: CHAT INTERNO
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
          PESTAÑA 7: CLASES GRUPALES (ORDENADAS LUNES A SÁBADO)
         ========================================================= */}
      {tab === "clases" && renderFormularioYGrillaClases()}

      {/* =========================================================
          PESTAÑA 8: EDITAR INICIO (PLANES, CARRUSEL, CLASES Y CARTELES)
         ========================================================= */}
      {tab === "inicio" && (
        <div className="space-y-8">
          <form
            onSubmit={handleGuardarPlanes}
            className="bg-zinc-900/85 border border-lime-400/35 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-lime-400" /> Planes y
                  Precios del Inicio
                </h3>
                <p className="text-xs text-zinc-400">
                  Modificá nombres, precios, descripciones, agregá nuevos abonos
                  o eliminá los que no uses.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAgregarPlan}
                className="bg-zinc-950 border border-lime-400/40 text-lime-300 hover:bg-lime-400 hover:text-zinc-950 font-bold text-xs px-3 py-2 rounded-xl inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar Plan
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {plansList.map((plan, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-3.5 border space-y-2.5 ${
                    plan.highlight
                      ? "bg-lime-400/10 border-lime-400/60"
                      : "bg-zinc-950 border-zinc-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-lime-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(plan.highlight)}
                        onChange={(e) =>
                          handleActualizarPlan(
                            idx,
                            "highlight",
                            e.target.checked,
                          )
                        }
                      />
                      <span>Destacar en verde</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleEliminarPlan(idx)}
                      className="text-zinc-500 hover:text-red-400 p-1 cursor-pointer"
                      title="Eliminar plan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="Nombre del plan (ej: Cuota Mensual)"
                    value={plan.name}
                    onChange={(e) =>
                      handleActualizarPlan(idx, "name", e.target.value)
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 font-bold text-white outline-none"
                  />

                  <input
                    type="text"
                    required
                    placeholder="Precio (ej: $45.000)"
                    value={plan.price}
                    onChange={(e) =>
                      handleActualizarPlan(idx, "price", e.target.value)
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 font-black text-lime-400 outline-none"
                  />

                  <input
                    type="text"
                    placeholder="Detalle (ej: Musculación + Funcional)"
                    value={plan.detail}
                    onChange={(e) =>
                      handleActualizarPlan(idx, "detail", e.target.value)
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-300 outline-none"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingPlans}
              className="bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingPlans ? "Guardando..." : "Guardar Planes y Precios"}
            </button>
          </form>

          <form
            onSubmit={handleGuardarRedes}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <div>
              <h3 className="font-bold text-white text-base">
                Redes Sociales y Contacto Rápido (Barra Superior)
              </h3>
              <p className="text-xs text-zinc-400">
                Si borrás el link de Instagram o el número de WhatsApp y
                guardás, ese ícono desaparece automáticamente del Inicio.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Link de Instagram
                </label>
                <input
                  type="text"
                  placeholder="Ej: https://www.instagram.com/cgcentergym/"
                  value={socialForm.instagramUrl}
                  onChange={(e) =>
                    setSocialForm({
                      ...socialForm,
                      instagramUrl: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">
                  Número de WhatsApp (solo números)
                </label>
                <input
                  type="text"
                  placeholder="Ej: 3816910675"
                  value={socialForm.whatsappNumber}
                  onChange={(e) =>
                    setSocialForm({
                      ...socialForm,
                      whatsappNumber: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingSocial}
              className="bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingSocial ? "Guardando..." : "Guardar Redes"}
            </button>
          </form>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-sky-400" /> Imágenes del
                Carrusel de Portada
              </h3>
              <p className="text-xs text-zinc-400">
                Agregá nuevas fotos del gimnasio o eliminá las imágenes actuales
                del carrusel principal.
              </p>
            </div>

            <form
              onSubmit={handleAgregarFotoCarrusel}
              className="flex flex-wrap items-center gap-2.5 text-xs bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5"
            >
              <input
                type="file"
                accept="image/*,.heic,.heif"
                onChange={(e) => setGalleryFile(e.target.files?.[0] || null)}
                className="text-xs text-zinc-300"
              />
              <input
                type="text"
                placeholder="Texto o descripción de la foto (opcional)"
                value={galleryCaption}
                onChange={(e) => setGalleryCaption(e.target.value)}
                className="flex-1 min-w-[200px] bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
              />
              <button
                type="submit"
                disabled={uploadingGallery}
                className="bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-zinc-950 font-black px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingGallery ? "Subiendo..." : "Agregar al Carrusel"}
              </button>
            </form>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {(siteConfig?.heroGallery || []).map((foto, idx) => (
                <div
                  key={foto._id || idx}
                  className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col"
                >
                  <img
                    src={foto.url}
                    alt={foto.caption || "Carrusel"}
                    className="w-full h-36 object-cover"
                  />
                  <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-zinc-300">
                      {foto.caption || `Imagen #${idx + 1}`}
                    </span>
                    {foto._id && (
                      <button
                        type="button"
                        onClick={() => handleEliminarFotoCarrusel(foto._id)}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer shrink-0"
                        title="Eliminar foto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="px-1">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Calendar className="w-4 h-4 text-lime-400" /> Clases Grupales
                Visibles en el Inicio
              </h3>
              <p className="text-xs text-zinc-400">
                Agregá, modificá o eliminá clases grupales. Siempre mantienen el
                orden Lunes, Martes, Miércoles, Jueves, Viernes y Sábado.
              </p>
            </div>
            {renderFormularioYGrillaClases()}
          </div>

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
                  Fecha del evento / aviso (opcional)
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
                  Hora (opcional)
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
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Publicar Cartel en el Inicio
            </button>
          </form>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-base">
              Carteles Publicados ({(siteConfig?.publicNotices || []).length})
            </h3>
            <div className="space-y-2.5">
              {(siteConfig?.publicNotices || []).map((n) => (
                <div
                  key={n._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-white text-sm">
                      {n.title}
                    </div>
                    <div className="text-zinc-400">
                      {n.badge ? `${n.badge} · ` : ""}
                      {n.eventDate ? `${n.eventDate} ` : ""}
                      {n.eventTime ? `(${n.eventTime} hs) ` : ""}
                      {n.price ? `· ${n.price}` : ""}
                    </div>
                    {n.subtitle && (
                      <div className="text-zinc-500 mt-0.5">{n.subtitle}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEliminarCartel(n._id)}
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-400 cursor-pointer"
                    title="Eliminar cartel"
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
          PESTAÑA 9: DESAFÍOS SEMANALES/MENSUALES (OPCIONALES) Y BUZÓN
         ========================================================= */}
      {tab === "desafios" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={handleCrearDesafio}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3 text-xs"
            >
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" /> Crear Desafío
                  Corto (Semanal o Mensual)
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Opcional, solo cuando quieras lanzar un reto corto. Al llegar
                  su fecha límite se corta solo, pero los puntos de los socios
                  siguen sumándose en el Desafío Anual.
                </p>
              </div>
              <input
                type="text"
                required
                placeholder="Título (ej: Desafío Mes de la Primavera)"
                value={newChallenge.title}
                onChange={(e) =>
                  setNewChallenge({ ...newChallenge, title: e.target.value })
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newChallenge.period}
                  onChange={(e) =>
                    setNewChallenge({ ...newChallenge, period: e.target.value })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                >
                  <option value="weekly">Semanal</option>
                  <option value="monthly">Mensual</option>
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
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Premio para el ganador (ej: 1 Mes Gratis + Proteína)"
                value={newChallenge.prize}
                onChange={(e) =>
                  setNewChallenge({ ...newChallenge, prize: e.target.value })
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <button
                type="submit"
                className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Iniciar Desafío Ahora
              </button>
            </form>

            {activeChallenges.map((ch) => (
              <div
                key={ch._id}
                className="bg-zinc-900/85 border border-amber-400/40 rounded-2xl p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-black text-white text-sm">
                      {ch.title}
                    </div>
                    <div className="text-amber-300">
                      Premio: {ch.prize} · Cierra:{" "}
                      {new Date(ch.endDate).toLocaleDateString("es-AR")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCerrarDesafio(ch)}
                    className="bg-lime-400 text-zinc-950 font-black px-3 py-2 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" /> Cerrar y Premiar
                  </button>
                </div>

                {(ch.leaderboard || []).slice(0, 5).map((item, idx) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between bg-zinc-950 px-3 py-2 rounded-xl"
                  >
                    <span>
                      <strong>#{idx + 1}</strong> {item.name}
                    </span>
                    <span className="font-black text-lime-400">
                      {item.points} pts
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-sky-400" /> Buzón de
              Sugerencias y Quejas ({feedbackList.length})
            </h3>
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
              {feedbackList.length === 0 ? (
                <div className="text-xs text-zinc-500">
                  Aún no hay mensajes en el buzón.
                </div>
              ) : (
                feedbackList.map((fb) => (
                  <div
                    key={fb._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span className="uppercase font-bold text-sky-400">
                        {fb.category} · {fb.senderName}
                      </span>
                      <span>
                        {new Date(fb.createdAt).toLocaleDateString("es-AR")}
                      </span>
                    </div>
                    <p className="text-zinc-200">{fb.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 10: COMUNIDAD
         ========================================================= */}
      {tab === "comunidad" && (
        <CommunityFeedPanel
          user={user}
          posts={posts}
          communityAds={siteConfig?.communityAds || []}
          pointsForPost={siteConfig?.pointsConfig?.communityPost ?? 20}
          annualRankingStarted={bloquearTablaPuntos}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}

      {tab === "clave" && <ChangePasswordCard notificar={notificar} />}
    </div>
  );
}
