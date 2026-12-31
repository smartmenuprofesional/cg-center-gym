import { useState, useEffect, useMemo } from "react";
import {
  UserCheck,
  MessageCircle,
  Calendar,
  Wrench,
  Package,
  ThumbsUp,
  Search,
  KeyRound,
  Check,
  X,
  Plus,
  Camera,
  Star,
  ShoppingBag,
  Sparkles,
  UserPlus,
  Pencil,
  Trash2,
  Phone,
  Mail,
  Dumbbell,
  MessageSquare,
  Send,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import StaffChatPanel from "../components/StaffChatPanel";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import ChangePasswordCard from "../components/ChangePasswordCard";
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

const nombreProfe = (name = "") =>
  `Prof. ${String(name)
    .replace(/^((prof\.?|profe)\s+)+/i, "")
    .trim()}`;

export default function EmployeeView({
  user,
  siteConfig,
  hasActiveChallenge,
  machines = [],
  classes = [],
  routines = [],
  staffUsers = [],
  products = [],
  posts = [],
  staffChatMessages = [],
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const puedeDarPuntos = Boolean(user.permissions?.canGivePoints);
  const puedeGestionarStock = Boolean(user.permissions?.canManageStock);
  const puedeRegistrarSocios = Boolean(user.permissions?.canRegisterClients);
  const puedeCrearRutinas = puedeGestionarRutinas(user);

  const [tab, setTab] = useState("socios");
  const [confirmState, setConfirmState] = useState(null);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [consultas, setConsultas] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [loadingConsultas, setLoadingConsultas] = useState(false);

  const cargarConsultas = async () => {
    setLoadingConsultas(true);
    try {
      const { data } = await api.get("/community/messages");
      setConsultas(data?.messages || []);
    } catch {
      notificar("No se pudieron cargar las consultas");
    } finally {
      setLoadingConsultas(false);
    }
  };

  useEffect(() => {
    if (tab === "consultas") {
      cargarConsultas();
    }
  }, [tab]);

  const handleResponderConsulta = async (msgId) => {
    const texto = (replyDrafts[msgId] || "").trim();
    if (!texto) return;
    try {
      const { data } = await api.post(`/community/messages/${msgId}/reply`, {
        body: texto,
      });
      setConsultas((prev) =>
        prev.map((m) => (m._id === msgId ? data.message : m)),
      );
      setReplyDrafts((prev) => ({ ...prev, [msgId]: "" }));
      notificar("Respuesta enviada al socio");
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo enviar la respuesta");
    }
  };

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

  // Cargar y editar Productos y Servicios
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

  const hayDesafioActivo = Boolean(hasActiveChallenge);
  const rankingAnualIniciado = Boolean(siteConfig?.annualRankingStarted);
  const bloquearPuntos = hayDesafioActivo || rankingAnualIniciado;

  const [reportMachineId, setReportMachineId] = useState(
    machines[0]?._id || "",
  );
  const [reportIssue, setReportIssue] = useState("");

  const [selectedClassId, setSelectedClassId] = useState(classes[0]?._id || "");
  const [selectedDate, setSelectedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [clientIdToBook, setClientIdToBook] = useState("");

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

  const claseActiva =
    classes.find((cls) => cls._id === (selectedClassId || classes[0]?._id)) ||
    null;
  const inscriptosClaseFecha = (claseActiva?.dateBookings || []).filter(
    (b) => b.date === selectedDate,
  );
  const cupoClaseActiva =
    claseActiva?.maxCapacity ?? claseActiva?.capacity ?? 15;

  const maquinasConProblema = machines.filter(
    (m) => m.status === "damaged" || m.status === "maintenance",
  );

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
      notificar("¡Socio registrado con éxito (Clave = DNI)!");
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
    if (!prodActivoId) {
      notificar("No hay productos cargados todavía");
      return;
    }
    try {
      await api.post("/ops/transactions", {
        clientId: cliente._id,
        productId: prodActivoId,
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

  const handleAgregarProducto = async (e) => {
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
          ? "Servicio cargado al catálogo"
          : "Producto cargado al stock",
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo agregar al catálogo");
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
      const payload =
        editProdForm.itemType === "service"
          ? {
              ...editProdForm,
              category: "servicios",
              pointsAwarded: 0,
              isRedeemable: false,
              redeemCostPoints: 0,
            }
          : editProdForm;
      const { data } = await api.put(`/ops/products/${prodId}`, payload);
      setEditingProdId("");
      notificar(
        data?.pointsLocked
          ? "Ítem actualizado (puntos bloqueados por desafío activo)"
          : "Ítem actualizado",
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al actualizar ítem");
    }
  };

  const handleEliminarProducto = (prod) => {
    setConfirmState({
      title: "Eliminar ítem",
      message: `¿Seguro que querés eliminar "${prod.name}" del catálogo?`,
      confirmText: "Eliminar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/products/${prod._id}`);
          notificar("Ítem eliminado");
          onRefresh();
        } catch {
          notificar("Error al eliminar ítem");
        }
      },
    });
  };

  const handleReportarFalla = async (e) => {
    e.preventDefault();
    const mId = reportMachineId || machines[0]?._id;
    if (!mId) {
      notificar("Seleccioná una máquina");
      return;
    }
    if (!reportIssue.trim()) return;
    try {
      await api.put(`/catalog/machines/${mId}/status`, {
        status: "damaged",
        issueNote: reportIssue.trim(),
      });
      setReportIssue("");
      notificar("Falla reportada a Mantenimiento");
      onRefresh();
    } catch {
      notificar("Error al reportar falla");
    }
  };

  const handleReservarParaSocio = async (e) => {
    e.preventDefault();
    const cId = selectedClassId || classes[0]?._id;
    if (!cId || !clientIdToBook) {
      notificar("Seleccioná una clase y un socio");
      return;
    }
    try {
      const { data } = await api.post(`/classes/${cId}/book`, {
        dateStr: selectedDate,
        clientId: clientIdToBook,
      });
      notificar(data?.mensaje || "Socio inscripto en la clase");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo inscribir");
    }
  };

  const handleCancelarReservaSocio = async (bookingUser) => {
    if (!claseActiva || !bookingUser?._id) return;
    try {
      const { data } = await api.post(`/classes/${claseActiva._id}/cancel`, {
        dateStr: selectedDate,
        clientId: bookingUser._id,
      });
      notificar(data?.mensaje || "Reserva cancelada");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo cancelar la reserva");
    }
  };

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

  const TABS = [
    { id: "socios", label: "Socios & Puntos", icon: UserCheck },
    ...(puedeGestionarStock
      ? [{ id: "stock", label: "Stock & Prod.", icon: Package }]
      : []),
    ...(puedeCrearRutinas
      ? [{ id: "rutinas", label: "Rutinas", icon: Dumbbell }]
      : []),
    { id: "consultas", label: "Consultas", icon: MessageSquare },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
    { id: "clave", label: "Mi Clave", icon: KeyRound },
    { id: "clases", label: "Clases", icon: Calendar },
    { id: "fallas", label: "Reportar Falla", icon: Wrench },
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

      {/* Cabecera Recepción */}
      <div className="bg-zinc-900/90 border border-sky-400/30 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase text-sky-400">
            {user.positionTitle || "Recepción · CG Center Gym"}
          </div>
          <h2 className="text-xl font-black text-white mt-0.5">
            Hola, {user.name}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          {puedeDarPuntos && (
            <span className="bg-lime-400/15 border border-lime-400/40 text-lime-300 px-3 py-1.5 rounded-xl font-bold">
              ✓ Puntos y Ventas
            </span>
          )}
          {puedeRegistrarSocios && (
            <span className="bg-sky-400/15 border border-sky-400/40 text-sky-300 px-3 py-1.5 rounded-xl font-bold">
              ✓ Alta Socios
            </span>
          )}
          {puedeGestionarStock && (
            <span className="bg-amber-400/15 border border-amber-400/40 text-amber-300 px-3 py-1.5 rounded-xl font-bold">
              ✓ Gestión Stock
            </span>
          )}
          {puedeCrearRutinas && (
            <span className="bg-purple-400/15 border border-purple-400/40 text-purple-300 px-3 py-1.5 rounded-xl font-bold">
              ✓ Armar Rutinas
            </span>
          )}
        </div>
      </div>

      {/* Navegación de pestañas */}
      <div className="flex flex-wrap gap-1.5 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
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
          PESTAÑA 1: SOCIOS, ALTA RÁPIDA Y PUNTOS
         ========================================================= */}
      {tab === "socios" && (
        <div className="space-y-4">
          {clientesPendientes.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-400/50 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-amber-300">
                Solicitudes de ingreso pendientes ({clientesPendientes.length})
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

          {/* Alta rápida de socio (si tiene permiso) */}
          {puedeRegistrarSocios && (
            <form
              onSubmit={handleCrearSocioRapido}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
            >
              <div className="font-bold text-white text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-lime-400" /> Registrar Nuevo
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
                    setNewClientForm({
                      ...newClientForm,
                      phone: e.target.value,
                    })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
                <input
                  type="email"
                  placeholder="Correo (opc.)"
                  value={newClientForm.email}
                  onChange={(e) =>
                    setNewClientForm({
                      ...newClientForm,
                      email: e.target.value,
                    })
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
          )}

          {/* Buscador */}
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
                placeholder="Buscar socio por DNI, nombre, teléfono o correo..."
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

          {/* Listado de socios */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 divide-y divide-zinc-800">
            {clientesFiltrados.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                No se encontraron socios.
              </div>
            ) : (
              clientesFiltrados.map((c) => {
                const abierto = selectedClientId === c._id;
                const editando =
                  editingClientId === c._id && puedeRegistrarSocios;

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
                          {puedeDarPuntos && (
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
                          )}

                          {puedeRegistrarSocios && (
                            <button
                              type="button"
                              onClick={() => abrirEdicionSocio(c)}
                              className="bg-zinc-950 border border-zinc-800 hover:border-sky-400 text-sky-300 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Editar
                            </button>
                          )}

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
                        </div>
                      </div>
                    )}

                    {abierto && puedeDarPuntos && (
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
          PESTAÑA 2: CARGAR Y EDITAR PRODUCTOS Y SERVICIOS (PERMISO STOCK)
         ========================================================= */}
      {tab === "stock" && puedeGestionarStock && (
        <div className="space-y-5">
          <form
            onSubmit={handleAgregarProducto}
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
                      : "Ej: Agua Mineral 500ml"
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
                      Stock inicial (u.) *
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
                  placeholder="Ej: 2000"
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
                    Puntos que suma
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
                      Puntos para canje
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Ej: 150"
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
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Guardar en Catálogo
            </button>
          </form>

          {/* Listado editable de Productos y Servicios */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm">
              Catálogo Actual ({products.length} ítems editables)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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

                        {editProdForm.itemType === "product" && (
                          <div>
                            <label className="block text-[10px] text-zinc-400 mb-0.5">
                              Categoría
                            </label>
                            <select
                              value={editProdForm.category}
                              onChange={(e) =>
                                setEditProdForm({
                                  ...editProdForm,
                                  category: e.target.value,
                                })
                              }
                              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                            >
                              {CATEGORIAS_PROD.filter(
                                (c) => c.id !== "servicios",
                              ).map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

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
                                Stock Disponible (u.)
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
                                {bloquearPuntos ? "(Bloqueado)" : ""}
                              </label>
                              <input
                                type="number"
                                disabled={bloquearPuntos}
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
                                {bloquearPuntos ? "(Bloqueado)" : ""}
                              </label>
                              <input
                                type="number"
                                disabled={bloquearPuntos}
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
                            onClick={() => handleEliminarProducto(p)}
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
        </div>
      )}

      {/* =========================================================
          PESTAÑA OPCIONAL: ARMAR, EDITAR Y ELIMINAR RUTINAS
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
                    className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2"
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
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 3: CHAT INTERNO 1 A 1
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
          PESTAÑA 4: RESERVAS DE CLASES EN MOSTRADOR
         ========================================================= */}
      {tab === "clases" && (
        <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-white text-base">
            Anotar Socio en Clase Grupal
          </h3>
          <form
            onSubmit={handleReservarParaSocio}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
          >
            <select
              value={selectedClassId || classes[0]?._id || ""}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
            >
              {classes.map((cls) => (
                <option key={cls._id} value={cls._id}>
                  {cls.dayOfWeek} {cls.startTime} hs · {cls.title}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
            />

            <select
              required
              value={clientIdToBook}
              onChange={(e) => setClientIdToBook(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
            >
              <option value="">Seleccionar socio...</option>
              {clientesAprobados.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} (DNI: {c.dni || "S/D"})
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black rounded-xl py-2.5 px-4 cursor-pointer"
            >
              Inscribir Socio
            </button>
          </form>

          {claseActiva && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-white">
                  Inscriptos para {claseActiva.title} · {selectedDate}
                </span>
                <span className="text-lime-400 font-bold">
                  Cupo: {inscriptosClaseFecha.length} / {cupoClaseActiva}
                </span>
              </div>

              {inscriptosClaseFecha.length === 0 ? (
                <div className="text-zinc-500">
                  Sin reservas cargadas para esta fecha.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 pt-1">
                  {inscriptosClaseFecha.map((b, idx) => (
                    <span
                      key={b._id || `${b.user?._id}-${idx}`}
                      className="inline-flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1 text-zinc-200"
                    >
                      <span>
                        {b.user?.name || "Socio"}
                        {b.user?.dni ? ` · ${b.user.dni}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCancelarReservaSocio(b.user)}
                        className="text-zinc-500 hover:text-red-400 cursor-pointer"
                        title="Cancelar reserva"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 5: REPORTAR FALLA DE MÁQUINA
         ========================================================= */}
      {tab === "fallas" && (
        <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-white text-base">
            Avisar Falla o Desperfecto a Mantenimiento
          </h3>
          <form
            onSubmit={handleReportarFalla}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
          >
            <select
              value={reportMachineId || machines[0]?._id || ""}
              onChange={(e) => setReportMachineId(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
            >
              {machines.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                  {m.status === "damaged"
                    ? " (Dañada)"
                    : m.status === "maintenance"
                      ? " (En mantenimiento)"
                      : ""}
                </option>
              ))}
            </select>

            <input
              type="text"
              required
              placeholder="Describí el problema (ej: cable gastado, tapizado...)"
              value={reportIssue}
              onChange={(e) => setReportIssue(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
            />

            <button
              type="submit"
              className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black rounded-xl py-2.5 px-4 cursor-pointer"
            >
              Enviar Reporte
            </button>
          </form>

          {maquinasConProblema.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-zinc-800 text-xs">
              <div className="font-bold text-amber-300">
                Máquinas actualmente con reporte ({maquinasConProblema.length}):
              </div>
              {maquinasConProblema.map((m) => (
                <div
                  key={m._id}
                  className="bg-zinc-950 border border-amber-500/30 rounded-xl px-3 py-2 flex flex-wrap justify-between gap-2"
                >
                  <span className="text-white font-bold">{m.name}</span>
                  <span className="text-amber-300">
                    {m.status === "damaged" ? "Dañada" : "En mantenimiento"}
                    {m.issueNote ? ` · ${m.issueNote}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 6: COMUNIDAD CG CENTER
         ========================================================= */}
      {tab === "comunidad" && (
        <CommunityFeedPanel
          user={user}
          posts={posts}
          communityAds={siteConfig?.communityAds || []}
          pointsForPost={siteConfig?.pointsConfig?.communityPost ?? 20}
          annualRankingStarted={bloquearPuntos}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}

      {/* =========================================================
          PESTAÑA: CONSULTAS DE SOCIOS (RESPONDER 1 A 1)
         ========================================================= */}
      {tab === "consultas" && (
        <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-white text-base">
                Consultas de Socios ({consultas.length})
              </h3>
              <p className="text-xs text-zinc-400">
                Respondé directamente al socio; tu respuesta le aparecerá en su
                panel de Consultas y Buzón.
              </p>
            </div>
            <button
              type="button"
              onClick={cargarConsultas}
              className="bg-zinc-950 border border-zinc-800 hover:border-lime-400 text-xs font-bold text-lime-400 px-3 py-1.5 rounded-xl cursor-pointer"
            >
              Actualizar
            </button>
          </div>

          {loadingConsultas ? (
            <div className="text-xs text-zinc-400">Cargando consultas...</div>
          ) : consultas.length === 0 ? (
            <div className="text-xs text-zinc-500 bg-zinc-950 border border-zinc-800 rounded-xl p-4">
              No hay consultas de socios en las últimas 24 hs.
            </div>
          ) : (
            <div className="space-y-3">
              {consultas.map((m) => (
                <div
                  key={m._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                    <span className="font-bold text-lime-400">
                      {m.sender?.name || "Socio"}
                      {m.sender?.dni ? ` · DNI: ${m.sender.dni}` : ""}
                    </span>
                    <span>
                      {new Date(m.createdAt).toLocaleString("es-AR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {m.subject && (
                    <div className="font-bold text-white">{m.subject}</div>
                  )}
                  <p className="text-zinc-200 whitespace-pre-line">{m.body}</p>

                  {(m.replies || []).length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {m.replies.map((rep, idx) => (
                        <div
                          key={rep._id || idx}
                          className="bg-zinc-900 border-l-2 border-lime-400 p-2.5 rounded-r-lg text-zinc-300"
                        >
                          <div className="text-[10px] font-bold text-lime-400">
                            {rep.sender?.name || "Staff CG"}:
                          </div>
                          <p className="whitespace-pre-line">{rep.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <input
                      type="text"
                      placeholder={`Responder a ${m.sender?.name || "socio"}...`}
                      value={replyDrafts[m._id] || ""}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [m._id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleResponderConsulta(m._id);
                        }
                      }}
                      className="flex-1 min-w-[200px] bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleResponderConsulta(m._id)}
                      className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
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

      {tab === "clave" && <ChangePasswordCard notificar={notificar} />}
    </div>
  );
}
