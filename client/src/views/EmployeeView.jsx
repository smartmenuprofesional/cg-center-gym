import { useState } from "react";
import {
  Search,
  ShoppingBag,
  Dumbbell,
  UserPlus,
  Check,
  X,
  Sparkles,
  Camera,
  Star,
  KeyRound,
  Package,
  MessageCircle,
  UserCheck,
  Users,
  Phone,
  Mail,
  Pencil,
} from "lucide-react";
import MachineRoutineBuilder from "../components/MachineRoutineBuilder";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import StaffChatPanel from "../components/StaffChatPanel";
import ConfirmModal from "../components/ConfirmModal";
import api from "../services/api";

const CATEGORIAS_PROD = [
  { id: "suplementos", label: "Suplementos" },
  { id: "bebidas", label: "Bebidas / Cantina" },
  { id: "ropa", label: "Ropa / Indumentaria" },
  { id: "accesorios", label: "Accesorios" },
];

export default function EmployeeView({
  user,
  siteConfig,
  machines = [],
  staffUsers = [],
  products = [],
  posts = [],
  staffChatMessages = [],
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [tab, setTab] = useState("socios");
  const [confirmState, setConfirmState] = useState(null);

  const [busqueda, setBusqueda] = useState("");
  const [managedClientId, setManagedClientId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [qtyProducto, setQtyProducto] = useState(1);

  const [newClient, setNewClient] = useState({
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

  const [newProd, setNewProd] = useState({
    name: "",
    category: "suplementos",
    stock: "10",
    price: "",
    pointsAwarded: "10",
  });

  const puedeDarPuntos = Boolean(user.permissions?.canGivePoints);
  const puedeGestionarStock = Boolean(user.permissions?.canManageStock);
  const puedeRegistrarSocios = Boolean(user.permissions?.canRegisterClients);
  const puedeArmarRutinas = Boolean(user.permissions?.canCreateRoutines);

  const igPoints = siteConfig?.pointsConfig?.igStory ?? 10;
  const googlePoints = siteConfig?.pointsConfig?.googleReview ?? 50;

  const profesores = staffUsers.filter(
    (u) => u.role === "trainer" || u.permissions?.canCreateRoutines === true,
  );

  const solicitudesPendientes = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus === "pending",
  );

  const sociosAprobados = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus !== "pending",
  );

  const q = busqueda.trim().toLowerCase();
  const sociosFiltrados = q
    ? sociosAprobados.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          (u.dni && u.dni.includes(q.replace(/\D/g, "") || q)) ||
          (u.phone && u.phone.toLowerCase().includes(q)),
      )
    : sociosAprobados.slice(0, 40);

  const handleAprobarSocio = async (socio) => {
    try {
      await api.post(`/ops/clients/${socio._id}/approve`);
      notificar(`¡Acceso aprobado para ${socio.name}!`);
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo aprobar la solicitud");
    }
  };

  const handleRechazarSocio = (socio) => {
    setConfirmState({
      title: "Rechazar solicitud",
      message: `¿Querés rechazar y eliminar la solicitud de ${socio.name}?`,
      confirmText: "Rechazar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/ops/clients/${socio._id}/reject`);
          notificar("Solicitud rechazada");
          onRefresh();
        } catch {
          notificar("Error al rechazar solicitud");
        }
      },
    });
  };

  const handleAltaSocio = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/clients", {
        ...newClient,
        assignedTrainer: newClient.assignedTrainer || null,
      });
      setNewClient({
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

  const abrirEdicionSocio = (s) => {
    setEditingClientId(s._id);
    setEditClientForm({
      name: s.name || "",
      dni: s.dni || "",
      phone: s.phone || "",
      email: s.email || "",
      assignedTrainer: s.assignedTrainer?._id || s.assignedTrainer || "",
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

  const handlePromoSocio = async (socio, promoType) => {
    try {
      const { data } = await api.post(`/ops/clients/${socio._id}/promo`, {
        promoType,
      });
      notificar(`¡+${data.pointsAwarded} pts acreditados a ${socio.name}!`);
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudieron acreditar los puntos",
      );
    }
  };

  const handleOperacionProducto = async (socio, mode) => {
    const prodId = selectedProductId || products[0]?._id;
    if (!prodId) return;
    try {
      await api.post("/ops/transactions", {
        clientId: socio._id,
        productId: prodId,
        mode,
        quantity: Number(qtyProducto) || 1,
      });
      setQtyProducto(1);
      notificar(
        mode === "redeem"
          ? `¡Canje registrado para ${socio.name}!`
          : `¡Venta y puntos acreditados a ${socio.name}!`,
      );
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo completar la operación",
      );
    }
  };

  const handleResetDni = async (socio) => {
    try {
      await api.post(`/ops/clients/${socio._id}/reset-password-dni`);
      notificar(`Clave restablecida al DNI (${socio.dni})`);
    } catch {
      notificar("Error al restablecer clave");
    }
  };

  const handleAgregarProducto = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/products", newProd);
      setNewProd({
        name: "",
        category: "suplementos",
        stock: "10",
        price: "",
        pointsAwarded: "10",
      });
      notificar("Producto agregado al inventario");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al guardar producto");
    }
  };

  const handleGuardarRutina = async (payload) => {
    try {
      await api.post("/routines", payload);
      notificar("Rutina asignada al socio");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al guardar rutina");
    }
  };

  const TABS_RECEPCION = [
    { id: "socios", label: "Socios & Puntos", icon: UserCheck },
    ...(puedeGestionarStock
      ? [{ id: "stock", label: "Stock & Prod.", icon: Package }]
      : []),
    ...(puedeArmarRutinas
      ? [{ id: "rutinas", label: "Armar Rutinas", icon: Dumbbell }]
      : []),
    { id: "comunidad", label: "Comunidad (24 hs)", icon: Users },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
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

      <div className="bg-zinc-900/90 border border-sky-400/30 rounded-3xl p-5">
        <div className="text-xs font-bold uppercase text-sky-400">
          {user.positionTitle || "Recepción · CG Center Gym"}
        </div>
        <h2 className="text-xl font-black text-white mt-0.5">
          Hola {user.name} · Mostrador y Atención
        </h2>
        <p className="text-xs text-zinc-400 mt-1">
          Buscá socios por DNI o nombre, acreditá bonos o ventas de productos,
          participá en la Comunidad y conversá con Administración.
        </p>
      </div>

      {/* Navegación por pestañas */}
      <div className="flex flex-wrap gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_RECEPCION.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? "bg-sky-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =========================================================
          PESTAÑA 1: SOCIOS, ALTAS Y PUNTOS
         ========================================================= */}
      {tab === "socios" && (
        <div className="space-y-5">
          {solicitudesPendientes.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-400/50 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" /> Solicitudes pendientes (
                {solicitudesPendientes.length})
              </div>
              {solicitudesPendientes.map((sol) => (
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
                      onClick={() => handleAprobarSocio(sol)}
                      className="bg-lime-400 text-zinc-950 font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Aprobar Acceso
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRechazarSocio(sol)}
                      className="p-1.5 text-zinc-400 hover:text-red-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {puedeRegistrarSocios && (
            <form
              onSubmit={handleAltaSocio}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
            >
              <div className="font-bold text-white text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-sky-400" /> Alta Rápida de
                Socio (Clave inicial = DNI)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Nombre y Apellido *"
                  value={newClient.name}
                  onChange={(e) =>
                    setNewClient({ ...newClient, name: e.target.value })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
                <input
                  type="text"
                  required
                  placeholder="DNI (sin puntos) *"
                  value={newClient.dni}
                  onChange={(e) =>
                    setNewClient({ ...newClient, dni: e.target.value })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
                <input
                  type="text"
                  placeholder="Teléfono (opcional)"
                  value={newClient.phone}
                  onChange={(e) =>
                    setNewClient({ ...newClient, phone: e.target.value })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
                <input
                  type="email"
                  placeholder="Correo (opcional)"
                  value={newClient.email}
                  onChange={(e) =>
                    setNewClient({ ...newClient, email: e.target.value })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
                <select
                  value={newClient.assignedTrainer}
                  onChange={(e) =>
                    setNewClient({
                      ...newClient,
                      assignedTrainer: e.target.value,
                    })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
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
                  className="bg-sky-400 hover:bg-sky-300 text-zinc-950 font-black rounded-xl py-2 px-4 cursor-pointer"
                >
                  + Registrar Socio
                </button>
              </div>
            </form>
          )}

          {/* Buscador */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder={`Buscar entre ${sociosAprobados.length} socios por DNI, apellido o nombre...`}
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-sky-400 rounded-xl pl-10 pr-4 py-2.5 text-xs outline-none"
              />
            </div>
          </div>

          {/* Listado */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 divide-y divide-zinc-800">
            {sociosFiltrados.map((s) => {
              const abierto = managedClientId === s._id;
              const editando = editingClientId === s._id;

              return (
                <div key={s._id} className="py-3 space-y-3 text-xs">
                  {editando ? (
                    <div className="bg-zinc-950 border border-sky-400/40 rounded-2xl p-3.5 space-y-2.5">
                      <div className="font-bold text-sky-400">
                        Editando ficha de {s.name}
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
                          onClick={() => handleGuardarEdicionSocio(s._id)}
                          className="px-3.5 py-1.5 rounded-xl bg-sky-400 text-zinc-950 font-bold cursor-pointer"
                        >
                          Guardar Cambios
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="font-bold text-white text-sm flex flex-wrap items-center gap-2">
                          <span>{s.name}</span>
                          <span className="text-[11px] bg-lime-400/15 text-lime-400 border border-lime-400/30 px-2 py-0.5 rounded-full font-black">
                            Anual: {s.points?.annual ?? 0} pts
                          </span>
                          <span className="text-[11px] bg-sky-500/15 text-sky-300 border border-sky-400/30 px-2 py-0.5 rounded-full font-bold">
                            Canjeables: {s.points?.redeemable ?? 0} pts
                          </span>
                          {s.assignedTrainer?.name && (
                            <span className="text-[11px] bg-purple-500/15 text-purple-300 border border-purple-400/30 px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                              <Dumbbell className="w-3 h-3" /> Prof.{" "}
                              {s.assignedTrainer.name}
                            </span>
                          )}
                        </div>
                        <div className="text-zinc-400 flex flex-wrap items-center gap-x-3">
                          <span>
                            DNI: <strong>{s.dni || "S/D"}</strong>
                          </span>
                          {s.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {s.phone}
                            </span>
                          )}
                          {s.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3" /> {s.email}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {puedeDarPuntos && (
                          <button
                            type="button"
                            onClick={() => {
                              setManagedClientId(abierto ? "" : s._id);
                              setQtyProducto(1);
                              if (!selectedProductId && products[0]) {
                                setSelectedProductId(products[0]._id);
                              }
                            }}
                            className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black px-3 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {abierto ? "Cerrar" : "+ Puntos / Venta"}
                          </button>
                        )}

                        {puedeRegistrarSocios && (
                          <>
                            <button
                              type="button"
                              onClick={() => abrirEdicionSocio(s)}
                              className="bg-zinc-950 border border-zinc-800 hover:border-sky-400 text-sky-300 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Editar
                            </button>

                            <button
                              type="button"
                              onClick={() => handleResetDni(s)}
                              className="bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-zinc-300 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" /> Clave = DNI
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {abierto && puedeDarPuntos && (
                    <div className="bg-zinc-950 border border-sky-400/40 rounded-2xl p-3.5 grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-sky-400" />{" "}
                          Acreditar Bonos a {s.name}:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handlePromoSocio(s, "ig_story")}
                            className="bg-zinc-900 hover:bg-zinc-800 border border-pink-500/40 text-pink-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" /> Historia IG (+
                            {igPoints} pts)
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePromoSocio(s, "google_review")}
                            className="bg-zinc-900 hover:bg-zinc-800 border border-amber-400/40 text-amber-300 font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" /> Reseña Google (+
                            {googlePoints} pts)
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
                            value={selectedProductId || products[0]?._id || ""}
                            onChange={(e) =>
                              setSelectedProductId(e.target.value)
                            }
                            className="flex-1 min-w-[160px] bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 outline-none"
                          >
                            {products.map((p) => (
                              <option key={p._id} value={p._id}>
                                {p.name} (Stock: {p.stock ?? 0} · $
                                {p.price.toLocaleString("es-AR")} · +
                                {p.pointsAwarded} pts)
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={qtyProducto}
                            onChange={(e) => setQtyProducto(e.target.value)}
                            className="w-16 bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-2 text-center font-bold outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleOperacionProducto(s, "buy")}
                            className="bg-lime-400 text-zinc-950 font-bold px-3 py-2 rounded-xl cursor-pointer"
                          >
                            Venta (+pts)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOperacionProducto(s, "redeem")}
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
          PESTAÑA 2: STOCK (CON ETIQUETAS CLARAS)
         ========================================================= */}
      {tab === "stock" && puedeGestionarStock && (
        <div className="space-y-5">
          <form
            onSubmit={handleAgregarProducto}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-bold text-white text-sm">
              Cargar Producto al Stock
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs items-end">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Agua mineral"
                  value={newProd.name}
                  onChange={(e) =>
                    setNewProd({ ...newProd, name: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Categoría</label>
                <select
                  value={newProd.category}
                  onChange={(e) =>
                    setNewProd({ ...newProd, category: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                >
                  {CATEGORIAS_PROD.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Stock inicial (u.) *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newProd.stock}
                  onChange={(e) =>
                    setNewProd({ ...newProd, stock: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Precio ($) *</label>
                <input
                  type="number"
                  required
                  placeholder="Ej: 1500"
                  value={newProd.price}
                  onChange={(e) =>
                    setNewProd({ ...newProd, price: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <button
                type="submit"
                className="bg-sky-400 text-zinc-950 font-black rounded-xl py-2.5 px-4 cursor-pointer"
              >
                + Guardar Stock
              </button>
            </div>
          </form>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {products.map((p) => (
              <div
                key={p._id}
                className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-white">{p.name}</div>
                  <div className="text-lime-400">
                    ${p.price.toLocaleString("es-AR")} · +{p.pointsAwarded} pts
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700 font-bold text-zinc-200">
                  Stock: {p.stock ?? 0}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 3: RUTINAS (SOLO SI TIENE PERMISO HABILITADO)
         ========================================================= */}
      {tab === "rutinas" && puedeArmarRutinas && (
        <MachineRoutineBuilder
          machines={machines}
          students={sociosAprobados}
          isClientSelf={false}
          onSaveRoutine={handleGuardarRutina}
          onPreviewImage={onPreviewImage}
        />
      )}

      {/* =========================================================
          PESTAÑA 4: COMUNIDAD (24 HS) — SIEMPRE DISPONIBLE PARA EMPLEADOS
         ========================================================= */}
      {tab === "comunidad" && (
        <CommunityFeedPanel
          user={user}
          posts={posts}
          communityAds={siteConfig?.communityAds || []}
          pointsForPost={siteConfig?.pointsConfig?.communityPost ?? 20}
          annualRankingStarted={Boolean(siteConfig?.annualRankingStarted)}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}

      {/* =========================================================
          PESTAÑA 5: CHAT PRIVADO CON CG CENTER GYM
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
    </div>
  );
}
