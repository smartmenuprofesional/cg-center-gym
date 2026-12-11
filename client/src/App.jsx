import { useState, useEffect, useCallback } from "react";
import {
  Dumbbell,
  Clock,
  MapPin,
  LogIn,
  LogOut,
  Home,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Camera,
  Sparkles,
  Calendar,
  Sun,
  Moon,
  KeyRound,
  X,
} from "lucide-react";
import api from "./services/api";
import AuthModal from "./components/AuthModal";
import ImageLightboxModal from "./components/ImageLightboxModal";
import DailyWelcomeBanner from "./components/DailyWelcomeBanner";
import InstallAppButton from "./components/InstallAppButton";
import AdminView from "./views/AdminView";
import EmployeeView from "./views/EmployeeView";
import TrainerView from "./views/TrainerView";
import ClientView from "./views/ClientView";
import MaintenanceView from "./views/MaintenanceView";
import SuperAdminView from "./views/SuperAdminView";

const ROL_BADGE = {
  superadmin: "SOPORTE MASTER",
  admin: "ADMINISTRACIÓN",
  employee: "RECEPCIÓN",
  trainer: "PROFESOR",
  maintenance: "MANTENIMIENTO",
  client: "SOCIO CG",
};

const DIAS_SEMANA = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const normalizarTexto = (txt = "") =>
  txt
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const horaAMinutos = (hora = "00:00") => {
  const [h, m] = String(hora).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const FORMATEAR_FECHA = (fechaStr) => {
  if (!fechaStr) return "";
  const [y, m, d] = fechaStr.split("-");
  if (!y || !m || !d) return fechaStr;
  return `${d}/${m}/${y}`;
};

export default function App() {
  const [user, setUser] = useState(null);
  const [siteConfig, setSiteConfig] = useState(null);
  const [publicClasses, setPublicClasses] = useState([]);
  const [showPublicHome, setShowPublicHome] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [toast, setToast] = useState("");
  const [previewImage, setPreviewImage] = useState(null);
  const [slideIdx, setSlideIdx] = useState(0);

  // Modal Cambiar Clave para cualquier usuario logueado
  const [showChangePassModal, setShowChangePassModal] = useState(false);
  const [passForm, setPassForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [changingPass, setChangingPass] = useState(false);

  // Modo Claro (Celeste y Gris Claro) / Modo Oscuro
  const [lightMode, setLightMode] = useState(() => {
    return localStorage.getItem("cg_theme_mode") === "light";
  });

  useEffect(() => {
    const html = document.documentElement;
    if (lightMode) {
      html.classList.add("theme-light");
      localStorage.setItem("cg_theme_mode", "light");
    } else {
      html.classList.remove("theme-light");
      localStorage.setItem("cg_theme_mode", "dark");
    }
  }, [lightMode]);

  useEffect(() => {
    document.documentElement.dataset.accent = siteConfig?.themeColor || "lime";
  }, [siteConfig?.themeColor]);

  // Datos operativos del panel
  const [machines, setMachines] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [trainersList, setTrainersList] = useState([]);
  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [posts, setPosts] = useState([]);
  const [messages, setMessages] = useState([]);
  const [staffChatMessages, setStaffChatMessages] = useState([]);
  const [ranking, setRanking] = useState([]);
  const [challengesData, setChallengesData] = useState({});
  const [feedbackList, setFeedbackList] = useState([]);
  const [auditData, setAuditData] = useState({ allChats: [], allPosts: [] });
  const [popupGlobal, setPopupGlobal] = useState(null);

  const notificar = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4200);
  }, []);

  const cargarPortadaPublica = useCallback(async () => {
    try {
      const { data } = await api.get("/catalog/public");
      setSiteConfig(data.config);
      setPublicClasses(data.classes || []);
    } catch (err) {
      console.error("Error portada:", err);
    }
  }, []);

  const cargarDatosUsuario = useCallback(async (u) => {
    if (!u) return;
    try {
      const [
        resMachines,
        resRoutines,
        resPosts,
        resMessages,
        resRanking,
        resChallenges,
      ] = await Promise.all([
        api.get("/catalog/machines"),
        api.get("/routines"),
        api.get("/community/posts"),
        api.get("/community/messages"),
        api.get("/community/ranking"),
        api.get("/ops/challenges"),
      ]);

      setMachines(resMachines.data.machines || []);
      setRoutines(resRoutines.data.routines || []);
      setPosts(resPosts.data.posts || []);
      setMessages(resMessages.data.messages || []);
      setRanking(resRanking.data.ranking || []);
      setChallengesData(resChallenges.data || {});

      if (u.role === "client") {
        const resAuthUsers = await api.get("/auth/users");
        const soloProfes = (resAuthUsers.data.users || []).filter(
          (item) =>
            item.role === "trainer" ||
            item.permissions?.canCreateRoutines === true,
        );
        setTrainersList(soloProfes);
      }

      if (u.role !== "client") {
        const [resUsers, resProducts, resChat] = await Promise.all([
          api.get("/community/users"),
          api.get("/catalog/products"),
          api.get("/ops/staff-chat"),
        ]);
        const todosUsuarios = resUsers.data.users || [];
        setStaffUsers(todosUsuarios);
        setTrainersList(
          todosUsuarios.filter(
            (item) =>
              item.role === "trainer" ||
              item.permissions?.canCreateRoutines === true,
          ),
        );
        setProducts(resProducts.data.products || []);
        const chats = resChat.data.messages || [];
        setStaffChatMessages(chats);

        if (u.role !== "admin" && u.role !== "superadmin") {
          const urgente = chats.find(
            (m) =>
              m.isPopup &&
              !m.popupDismissed &&
              (m.recipients || []).some((r) => (r._id || r) === u._id),
          );
          setPopupGlobal(urgente || null);
        }
      }

      if (u.role === "admin" || u.role === "superadmin") {
        const [resTx, resFb] = await Promise.all([
          api.get("/ops/finance-summary"),
          api.get("/ops/feedback"),
        ]);
        setTransactions(resTx.data.recentTransactions || []);
        setFeedbackList(resFb.data.feedback || []);
      }

      if (u.role === "superadmin") {
        const resAudit = await api.get("/ops/super/audit");
        setAuditData(resAudit.data || { allChats: [], allPosts: [] });
      }
    } catch (err) {
      console.error("Error cargando panel:", err);
    }
  }, []);

  const verificarSesion = useCallback(async () => {
    const token = localStorage.getItem("cg_token");
    if (!token) return;
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user);
      await cargarDatosUsuario(data.user);
    } catch {
      localStorage.removeItem("cg_token");
    }
  }, [cargarDatosUsuario]);

  useEffect(() => {
    cargarPortadaPublica();
    verificarSesion();
  }, [cargarPortadaPublica, verificarSesion]);

  const refrescarTodo = useCallback(async () => {
    await cargarPortadaPublica();
    if (user) {
      try {
        const { data } = await api.get("/auth/me");
        setUser(data.user);
        await cargarDatosUsuario(data.user);
      } catch {
        // Silencioso
      }
    }
  }, [cargarPortadaPublica, cargarDatosUsuario, user]);

  useEffect(() => {
    if (!user || user.role === "client") return;
    const interval = setInterval(() => {
      cargarDatosUsuario(user);
    }, 15000);
    return () => clearInterval(interval);
  }, [user, cargarDatosUsuario]);

  const handleLoginSuccess = async (loggedUser) => {
    setUser(loggedUser);
    setShowPublicHome(false);
    await cargarDatosUsuario(loggedUser);
  };

  const handleLogout = () => {
    localStorage.removeItem("cg_token");
    setUser(null);
    setShowPublicHome(false);
    setPopupGlobal(null);
  };

  const handleCambiarAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user?._id) return;
    try {
      const fd = new FormData();
      fd.append("imagen", file);
      const { data } = await api.post(`/ops/clients/${user._id}/avatar`, fd);
      setUser(data.client);
      notificar("Foto de perfil actualizada");
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo actualizar la foto de perfil",
      );
    }
  };

  const handleSubmitCambiarClave = async (e) => {
    e.preventDefault();
    if (passForm.newPassword.length < 4) {
      notificar("La nueva clave debe tener al menos 4 caracteres");
      return;
    }
    if (passForm.newPassword !== passForm.confirmPassword) {
      notificar("Las contraseñas nuevas no coinciden");
      return;
    }
    setChangingPass(true);
    try {
      await api.post("/auth/change-password", {
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword,
      });
      setPassForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setShowChangePassModal(false);
      notificar("¡Contraseña actualizada con éxito!");
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo cambiar la contraseña",
      );
    } finally {
      setChangingPass(false);
    }
  };

  const cerrarPopupGlobal = async (msgId) => {
    try {
      await api.post(`/ops/staff-chat/${msgId}/dismiss-popup`);
      setPopupGlobal(null);
      refrescarTodo();
    } catch {
      setPopupGlobal(null);
    }
  };

  const galeria = siteConfig?.heroGallery || [];
  const mostrarPanelPrivado = user && !showPublicHome;
  const logoPrincipal = siteConfig?.logoUrl || "/logo-cg.png";

  const cartelesActivos = [
    ...(siteConfig?.announcementBanner?.active &&
    siteConfig?.announcementBanner?.title
      ? [
          {
            _id: "legacy-banner",
            type: siteConfig.announcementBanner.type || "lime",
            badge: siteConfig.announcementBanner.badge,
            title: siteConfig.announcementBanner.title,
            subtitle: siteConfig.announcementBanner.subtitle,
            price: "",
            eventDate: "",
            eventTime: "",
          },
        ]
      : []),
    ...(siteConfig?.specialClassPromo?.active &&
    siteConfig?.specialClassPromo?.title
      ? [
          {
            _id: "legacy-promo",
            type: "amber",
            badge: "Clase Especial",
            title: siteConfig.specialClassPromo.title,
            subtitle: siteConfig.specialClassPromo.schedule,
            price: siteConfig.specialClassPromo.price,
            eventDate: "",
            eventTime: "",
          },
        ]
      : []),
    ...(siteConfig?.publicNotices || []),
  ];

  const estiloCartel = (tipo) => {
    if (tipo === "red") return "bg-red-500/15 border-red-500/40 text-red-200";
    if (tipo === "amber")
      return "bg-amber-400/15 border-amber-400/40 text-amber-200";
    if (tipo === "sky") return "bg-sky-500/15 border-sky-400/40 text-sky-200";
    return "bg-lime-400/15 border-lime-400/40 text-lime-200";
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-lime-400 text-zinc-950 font-black text-xs px-4 py-3 rounded-2xl shadow-2xl border border-black/10">
          {toast}
        </div>
      )}

      {user && <DailyWelcomeBanner user={user} />}

      <ImageLightboxModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />

      {/* MODAL CAMBIAR CONTRASEÑA */}
      {showChangePassModal && user && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCambiarClave}
            className="bg-zinc-900 border border-lime-400/50 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-lime-400 font-black text-sm">
                <KeyRound className="w-4 h-4" />
                <span>Cambiar Mi Contraseña</span>
              </div>
              <button
                type="button"
                onClick={() => setShowChangePassModal(false)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Contraseña actual
                </label>
                <input
                  type="password"
                  required
                  value={passForm.currentPassword}
                  onChange={(e) =>
                    setPassForm({
                      ...passForm,
                      currentPassword: e.target.value,
                    })
                  }
                  placeholder="Tu contraseña actual (o DNI si nunca la cambiaste)"
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Nueva contraseña
                </label>
                <input
                  type="password"
                  required
                  value={passForm.newPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, newPassword: e.target.value })
                  }
                  placeholder="Mínimo 4 caracteres"
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Repetir nueva contraseña
                </label>
                <input
                  type="password"
                  required
                  value={passForm.confirmPassword}
                  onChange={(e) =>
                    setPassForm({
                      ...passForm,
                      confirmPassword: e.target.value,
                    })
                  }
                  placeholder="Repetí la nueva contraseña"
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-white outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowChangePassModal(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={changingPass}
                className="px-4 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-black cursor-pointer"
              >
                {changingPass ? "Guardando..." : "Guardar Nueva Clave"}
              </button>
            </div>
          </form>
        </div>
      )}

      {popupGlobal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border-2 border-amber-400 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-400">
              <BellRing className="w-6 h-6 animate-bounce shrink-0" />
              <div className="text-xs font-black uppercase tracking-wider">
                Aviso Urgente de Administración
              </div>
            </div>
            {popupGlobal.body && (
              <p className="text-base font-semibold text-white bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
                {popupGlobal.body}
              </p>
            )}
            {popupGlobal.image?.url && (
              <img
                src={popupGlobal.image.url}
                alt="Adjunto"
                className="w-full max-h-72 object-contain rounded-xl border border-zinc-800 bg-zinc-950"
              />
            )}
            <button
              type="button"
              onClick={() => cerrarPopupGlobal(popupGlobal._id)}
              className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-sm py-3 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Entendido
            </button>
          </div>
        </div>
      )}

      <AuthModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={handleLoginSuccess}
      />

      {/* BARRA SUPERIOR */}
      <header className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-2">
          {mostrarPanelPrivado ? (
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <label
                className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-lime-400 cursor-pointer shrink-0 group"
                title="Cambiar foto de perfil"
              >
                <img
                  src={
                    user.avatar?.url ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      user.name,
                    )}&background=a3e635&color=09090b&bold=true`
                  }
                  alt={user.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white">
                  <Camera className="w-3.5 h-3.5" />
                </span>
                <input
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="hidden"
                  onChange={handleCambiarAvatar}
                />
              </label>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-black text-white text-xs sm:text-sm truncate max-w-[125px] sm:max-w-[220px]">
                    {user.role === "admin" ? "CG Center Gym" : user.name}
                  </span>
                  <span className="text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full bg-lime-400/15 border border-lime-400/40 text-lime-400 shrink-0">
                    {ROL_BADGE[user.role] || user.role}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {user.email || (user.dni ? `DNI ${user.dni}` : "")}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              {siteConfig?.logoUrl ? (
                <img
                  src={siteConfig.logoUrl}
                  alt="CG Center Gym"
                  className="w-10 h-10 rounded-full object-cover border border-lime-400 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-2xl bg-lime-400 text-zinc-950 flex items-center justify-center font-black shrink-0">
                  <Dumbbell className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="font-black text-white text-sm tracking-tight truncate">
                  CG CENTER GYM
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {siteConfig?.address ||
                    "Av. Roca 523 · San Miguel de Tucumán"}
                </div>
              </div>
            </div>
          )}

          {/* Botones de navegación + Instalar App + Modo Claro / Oscuro + Cambiar Clave */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <InstallAppButton logoUrl={logoPrincipal} />
            </div>

            <button
              type="button"
              onClick={() => setLightMode(!lightMode)}
              className="p-2 sm:p-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              title={
                lightMode ? "Cambiar a Modo Oscuro" : "Cambiar a Modo Claro"
              }
            >
              {lightMode ? (
                <>
                  <Moon className="w-4 h-4 text-sky-600" />
                  <span className="hidden md:inline">Oscuro</span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="hidden md:inline">Claro</span>
                </>
              )}
            </button>

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowChangePassModal(true)}
                  className="p-2 sm:px-3 sm:py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  title="Cambiar contraseña"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden lg:inline">Cambiar Clave</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPublicHome(!showPublicHome)}
                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 text-lime-400" />
                  <span className="hidden sm:inline">
                    {showPublicHome ? "Mi Panel" : "Inicio"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="bg-zinc-900 hover:bg-red-500/20 border border-zinc-800 hover:border-red-500/40 text-zinc-300 hover:text-red-300 text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Ingresar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {mostrarPanelPrivado ? (
          <>
            {user.role === "admin" && (
              <AdminView
                user={user}
                siteConfig={siteConfig}
                classes={publicClasses}
                staffUsers={staffUsers}
                products={products}
                transactions={transactions}
                posts={posts}
                staffChatMessages={staffChatMessages}
                feedbackList={feedbackList}
                challengesData={challengesData}
                onRefresh={refrescarTodo}
                onPreviewImage={setPreviewImage}
                notificar={notificar}
              />
            )}

            {user.role === "employee" && (
              <EmployeeView
                user={user}
                siteConfig={siteConfig}
                machines={machines}
                classes={publicClasses}
                staffUsers={staffUsers}
                products={products}
                posts={posts}
                staffChatMessages={staffChatMessages}
                clientMessages={messages}
                onRefresh={refrescarTodo}
                onPreviewImage={setPreviewImage}
                notificar={notificar}
              />
            )}

            {user.role === "trainer" && (
              <TrainerView
                user={user}
                siteConfig={siteConfig}
                machines={machines}
                classes={publicClasses}
                routines={routines}
                staffUsers={staffUsers}
                posts={posts}
                messages={messages}
                staffChatMessages={staffChatMessages}
                onRefresh={refrescarTodo}
                onPreviewImage={setPreviewImage}
                notificar={notificar}
              />
            )}

            {user.role === "client" && (
              <ClientView
                user={user}
                siteConfig={siteConfig}
                machines={machines}
                classes={publicClasses}
                routines={routines}
                trainers={trainersList}
                ranking={ranking}
                posts={posts}
                messages={messages}
                challengesData={challengesData}
                onRefresh={refrescarTodo}
                onPreviewImage={setPreviewImage}
                onOpenChangePassword={() => setShowChangePassModal(true)}
                onChangeAvatar={handleCambiarAvatar}
                logoUrl={logoPrincipal}
                notificar={notificar}
              />
            )}

            {user.role === "maintenance" && (
              <MaintenanceView
                user={user}
                siteConfig={siteConfig}
                machines={machines}
                staffUsers={staffUsers}
                posts={posts}
                staffChatMessages={staffChatMessages}
                onRefresh={refrescarTodo}
                onPreviewImage={setPreviewImage}
                notificar={notificar}
              />
            )}

            {user.role === "superadmin" && (
              <SuperAdminView
                siteConfig={siteConfig}
                staffUsers={staffUsers}
                auditData={auditData}
                onRefresh={refrescarTodo}
                onPreviewImage={setPreviewImage}
                notificar={notificar}
              />
            )}
          </>
        ) : (
          /* PORTADA PÚBLICA */
          <div className="space-y-10">
            {cartelesActivos.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cartelesActivos.map((item) => (
                  <div
                    key={item._id}
                    className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${estiloCartel(
                      item.type,
                    )}`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.badge && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-black/20">
                            {item.badge}
                          </span>
                        )}
                        {(item.eventDate || item.eventTime) && (
                          <span className="text-[11px] font-bold inline-flex items-center gap-1 bg-black/20 px-2.5 py-0.5 rounded-full">
                            <Calendar className="w-3 h-3" />
                            {item.eventDate
                              ? FORMATEAR_FECHA(item.eventDate)
                              : ""}
                            {item.eventTime ? ` · ${item.eventTime} hs` : ""}
                          </span>
                        )}
                      </div>

                      <div className="font-black text-base text-white">
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div className="text-xs opacity-90">
                          {item.subtitle}
                        </div>
                      )}
                    </div>

                    {item.price && (
                      <div className="font-black text-sm bg-black/25 text-white px-3.5 py-1.5 rounded-xl shrink-0">
                        {item.price}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Hero + Carrusel */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 bg-lime-400/10 border border-lime-400/30 text-lime-400 text-xs font-bold px-3.5 py-1.5 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" /> Musculación · Funcional ·
                  Duchas
                </div>

                <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight">
                  {siteConfig?.heroTitle || "COMENZÁ AHORA EL CAMBIO"}
                </h1>

                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                  {siteConfig?.heroSubtitle}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5 flex items-center gap-3">
                    <Clock className="w-5 h-5 text-lime-400 shrink-0" />
                    <div>
                      <div className="text-[11px] text-zinc-400">
                        Lunes a Viernes
                      </div>
                      <div className="font-bold text-white text-xs">
                        {siteConfig?.hoursWeekdays || "06:00 a 00:00 hs"}
                      </div>
                    </div>
                  </div>
                  <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5 flex items-center gap-3">
                    <Clock className="w-5 h-5 text-lime-400 shrink-0" />
                    <div>
                      <div className="text-[11px] text-zinc-400">Sábados</div>
                      <div className="font-bold text-white text-xs">
                        {siteConfig?.hoursSaturday || "09:00 a 21:00 hs"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                {galeria.length > 0 ? (
                  <div className="relative rounded-3xl overflow-hidden border border-zinc-800 bg-zinc-900 h-72 sm:h-96">
                    <img
                      src={galeria[slideIdx % galeria.length]?.url}
                      alt="CG Center Gym"
                      className="w-full h-full object-cover"
                    />
                    {galeria.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setSlideIdx(
                              (prev) =>
                                (prev - 1 + galeria.length) % galeria.length,
                            )
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black cursor-pointer"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSlideIdx((prev) => (prev + 1) % galeria.length)
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black cursor-pointer"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="rounded-3xl border border-zinc-800 bg-zinc-900/80 h-72 flex flex-col items-center justify-center text-zinc-500 p-6 text-center">
                    <Dumbbell className="w-12 h-12 text-lime-400 mb-2" />
                    <div className="font-bold text-white text-sm">
                      CG Center Gym · Sala de Musculación y Funcional
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Planes y Abonos */}
            <section className="space-y-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  Planes y Abonos
                </h2>
                <p className="text-xs text-zinc-400">
                  Sumá puntos entrenando, reservando clases y participando en la
                  comunidad para canjear premios.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(siteConfig?.plans || []).map((plan, idx) => (
                  <div
                    key={idx}
                    className={`rounded-3xl p-5 border space-y-2 ${
                      plan.highlight
                        ? "bg-lime-400/10 border-lime-400/60"
                        : "bg-zinc-900/85 border-zinc-800"
                    }`}
                  >
                    <div className="font-bold text-white text-base">
                      {plan.name}
                    </div>
                    <div className="text-2xl font-black text-lime-400">
                      {plan.price}
                    </div>
                    <p className="text-xs text-zinc-300">{plan.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Calendario Semanal en Columnas */}
            {publicClasses.length > 0 && (
              <section className="space-y-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-white">
                    Clases Grupales
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Reservá tu lugar por fecha desde tu panel de socio.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 items-start">
                  {DIAS_SEMANA.map((dia) => {
                    const clasesDelDia = publicClasses
                      .filter(
                        (c) =>
                          normalizarTexto(c.dayOfWeek) === normalizarTexto(dia),
                      )
                      .sort(
                        (a, b) =>
                          horaAMinutos(a.startTime) - horaAMinutos(b.startTime),
                      );

                    return (
                      <div
                        key={dia}
                        className="bg-zinc-900/85 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col"
                      >
                        <div className="bg-zinc-950 border-b border-zinc-800 px-3.5 py-2.5 flex items-center justify-between">
                          <span className="font-black text-xs uppercase tracking-wider text-lime-400">
                            {dia}
                          </span>
                          <span className="text-[11px] font-bold text-zinc-500">
                            {clasesDelDia.length}
                          </span>
                        </div>

                        <div className="p-2.5 space-y-2.5">
                          {clasesDelDia.length === 0 ? (
                            <div className="text-[11px] text-zinc-500 text-center py-6 px-2">
                              Musculación libre
                            </div>
                          ) : (
                            clasesDelDia.map((cls) => (
                              <div
                                key={cls._id}
                                className="bg-zinc-950/90 border border-zinc-800 hover:border-lime-400/50 rounded-xl p-3 space-y-1 transition"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-black text-lime-400">
                                    {cls.startTime} hs
                                  </span>
                                  {cls.price && (
                                    <span className="text-[10px] font-bold bg-sky-500/15 text-sky-400 px-1.5 py-0.5 rounded-md">
                                      {cls.price}
                                    </span>
                                  )}
                                </div>

                                <div className="font-bold text-white text-sm leading-snug">
                                  {cls.title}
                                </div>

                                <div className="text-[11px] text-zinc-400">
                                  Profe: {cls.trainer?.name || "Staff CG"}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-zinc-800 py-5 text-center text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-center gap-3">
          <div className="inline-flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-lime-400" />
            <span>
              CG Center Gym ·{" "}
              {siteConfig?.address || "Av. Roca 523 · San Miguel de Tucumán"}
            </span>
          </div>
          <InstallAppButton logoUrl={logoPrincipal} />
        </div>
      </footer>
    </div>
  );
}
