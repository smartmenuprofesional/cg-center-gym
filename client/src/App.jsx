import { useState, useEffect, useCallback } from "react";
import {
  MapPin,
  Clock,
  CheckCircle2,
  Dumbbell,
  Calendar,
  Sparkles,
  ArrowRight,
  Flame,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  LogOut,
  Home,
  LayoutDashboard,
  MessageCircle,
} from "lucide-react";
import api from "./services/api";
import AuthModal from "./components/AuthModal";
import InstallAppButton from "./components/InstallAppButton";
import DailyWelcomeBanner from "./components/DailyWelcomeBanner";
import ImageLightboxModal from "./components/ImageLightboxModal";
import TermsModal from "./components/TermsModal";
import ClientView from "./views/ClientView";
import TrainerView from "./views/TrainerView";
import EmployeeView from "./views/EmployeeView";
import MaintenanceView from "./views/MaintenanceView";
import AdminView from "./views/AdminView";
import SuperAdminView from "./views/SuperAdminView";

const DIAS_GRILLA = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const PLANES_DEFAULT = [
  {
    name: "Quincena",
    price: "$37.000",
    detail: "Acceso por 15 días · Musculación + Funcional",
  },
  {
    name: "Cuota Mensual",
    price: "$45.000",
    detail:
      "Efectivo / Transferencia ($47.000 lista) · Musculación + Funcional",
    highlight: true,
  },
  {
    name: "Gym + Artes Marciales",
    price: "$80.000",
    detail: "Pase combinado Musculación + todas las Artes Marciales",
  },
  {
    name: "Promo 3 Meses",
    price: "$120.000",
    detail: "Abono trimestral promocional",
  },
  {
    name: "Promo 6 Meses",
    price: "$280.000",
    detail: "Abono semestral promocional",
  },
  {
    name: "Promo Anual",
    price: "$420.000",
    detail: "Todo el año entrenando al mejor precio",
  },
];

const NOTICE_STYLES = {
  lime: "bg-lime-400/15 border-lime-400/40 text-lime-300",
  sky: "bg-sky-500/15 border-sky-400/40 text-sky-300",
  amber: "bg-amber-500/15 border-amber-400/40 text-amber-300",
  red: "bg-red-500/15 border-red-500/40 text-red-300",
};

const EMPTY_AUDIT = {
  allChats: [],
  allPosts: [],
  rankingBackups: [],
};

const normalizarTexto = (txt = "") =>
  String(txt)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const horaAMinutos = (hora = "00:00") => {
  const [h, m] = String(hora).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const formatearFecha = (fechaStr) => {
  if (!fechaStr) return "";
  const [y, m, d] = String(fechaStr).split("-");
  if (!y || !m || !d) return fechaStr;
  return `${d}/${m}/${y}`;
};

function Instagram({ className = "w-4 h-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [vista, setVista] = useState("public");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [toast, setToast] = useState("");
  const [cargando, setCargando] = useState(true);

  const [lightMode, setLightMode] = useState(() => {
    return localStorage.getItem("cg_theme") === "light";
  });

  useEffect(() => {
    const html = document.documentElement;
    if (lightMode) {
      html.classList.add("theme-light");
      localStorage.setItem("cg_theme", "light");
    } else {
      html.classList.remove("theme-light");
      localStorage.setItem("cg_theme", "dark");
    }
  }, [lightMode]);

  const [siteConfig, setSiteConfig] = useState(null);
  const [publicClasses, setPublicClasses] = useState([]);
  const [slideIndex, setSlideIndex] = useState(0);

  const [machines, setMachines] = useState([]);
  const [classes, setClasses] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [ranking, setRanking] = useState([]);
  const [posts, setPosts] = useState([]);
  const [messages, setMessages] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [staffChatMessages, setStaffChatMessages] = useState([]);
  const [challengesData, setChallengesData] = useState({});
  const [feedbackList, setFeedbackList] = useState([]);
  const [auditData, setAuditData] = useState(EMPTY_AUDIT);

  const limpiarEstadoPrivado = useCallback(() => {
    setMachines([]);
    setClasses([]);
    setRoutines([]);
    setRanking([]);
    setPosts([]);
    setMessages([]);
    setStaffUsers([]);
    setProducts([]);
    setTransactions([]);
    setStaffChatMessages([]);
    setChallengesData({});
    setFeedbackList([]);
    setAuditData(EMPTY_AUDIT);
  }, []);

  const notificar = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? "" : prev));
    }, 3800);
  }, []);

  const cargarPortadaPublica = useCallback(async () => {
    try {
      const { data } = await api.get("/catalog/public");
      setSiteConfig(data.config || null);
      setPublicClasses(data.classes || []);
      return data.classes || [];
    } catch {
      return [];
    }
  }, []);

  const cargarDatosPrivados = useCallback(
    async (usuarioActual, fallbackClases = []) => {
      if (!usuarioActual) return;
      const role = usuarioActual.role;
      const usaMaquinas = [
        "client",
        "trainer",
        "employee",
        "maintenance",
        "admin",
        "superadmin",
      ].includes(role);
      const usaClases = role !== "superadmin";
      const usaRutinas =
        ["client", "trainer", "admin"].includes(role) ||
        (["employee", "maintenance"].includes(role) &&
          Boolean(usuarioActual.permissions?.canCreateRoutines));
      const usaPosts = role !== "superadmin";
      const usaRanking = role === "client";
      const usaDesafios = ["client", "admin", "employee"].includes(role);
      const usaProductos = ["client", "employee", "admin"].includes(role);
      const usaStaff = [
        "admin",
        "superadmin",
        "employee",
        "trainer",
        "maintenance",
      ].includes(role);
      const usaStaffChat = [
        "admin",
        "employee",
        "trainer",
        "maintenance",
      ].includes(role);
      const usaMensajes = [
        "client",
        "trainer",
        "employee",
        "admin",
        "superadmin",
      ].includes(role);
      const usaAdmin = role === "admin";
      const usaSuperAdmin = role === "superadmin";

      try {
        const [
          machRes,
          clsRes,
          routRes,
          postRes,
          rankRes,
          chalRes,
          prodRes,
          usrRes,
          chatRes,
          msgRes,
          stockRes,
          fbRes,
          auditRes,
        ] = await Promise.all([
          usaMaquinas
            ? api
                .get("/catalog/machines")
                .catch(() => ({ data: { machines: [] } }))
            : null,
          usaClases
            ? api.get("/classes").catch(() => ({ data: { classes: [] } }))
            : null,
          usaRutinas
            ? api.get("/routines").catch(() => ({ data: { routines: [] } }))
            : null,
          usaPosts
            ? api.get("/community/posts").catch(() => ({ data: { posts: [] } }))
            : null,
          usaRanking
            ? api
                .get("/community/ranking")
                .catch(() => ({ data: { ranking: [] } }))
            : null,
          usaDesafios
            ? api.get("/ops/challenges").catch(() => ({ data: {} }))
            : null,
          usaProductos
            ? api.get("/ops/products").catch(() => ({ data: { products: [] } }))
            : null,
          usaStaff
            ? api.get("/community/users").catch(() => ({ data: { users: [] } }))
            : null,
          usaStaffChat
            ? api
                .get("/ops/staff-chat")
                .catch(() => ({ data: { messages: [] } }))
            : null,
          usaMensajes
            ? api
                .get("/community/messages")
                .catch(() => ({ data: { messages: [] } }))
            : null,
          usaAdmin
            ? api
                .get("/ops/stock-summary")
                .catch(() => ({ data: { recentTransactions: [] } }))
            : null,
          usaAdmin
            ? api.get("/ops/feedback").catch(() => ({ data: { feedback: [] } }))
            : null,
          usaSuperAdmin
            ? api.get("/ops/super/audit").catch(() => ({ data: EMPTY_AUDIT }))
            : null,
        ]);

        if (machRes) setMachines(machRes.data.machines || []);
        if (clsRes) {
          const listaClases =
            clsRes.data.classes && clsRes.data.classes.length > 0
              ? clsRes.data.classes
              : fallbackClases;
          setClasses(listaClases);
        }
        if (routRes) setRoutines(routRes.data.routines || []);
        if (postRes) setPosts(postRes.data.posts || []);
        if (rankRes) setRanking(rankRes.data.ranking || rankRes.data || []);
        if (chalRes) setChallengesData(chalRes.data || {});
        if (prodRes) setProducts(prodRes.data.products || []);
        if (usrRes) setStaffUsers(usrRes.data.users || []);
        if (chatRes) setStaffChatMessages(chatRes.data.messages || []);
        if (msgRes) setMessages(msgRes.data.messages || []);
        if (stockRes) setTransactions(stockRes.data.recentTransactions || []);
        if (fbRes) setFeedbackList(fbRes.data.feedback || []);
        if (auditRes) {
          setAuditData({
            allChats: auditRes.data.allChats || [],
            allPosts: auditRes.data.allPosts || [],
            rankingBackups: auditRes.data.rankingBackups || [],
          });
        }
      } catch {
        // Mantiene estado actual ante errores de red puntuales
      }
    },
    [],
  );

  const refrescarTodoYUsuario = useCallback(async () => {
    const token = localStorage.getItem("cg_token");
    if (!token) {
      await cargarPortadaPublica();
      return;
    }
    const [clasesPub, meRes] = await Promise.all([
      cargarPortadaPublica(),
      api.get("/auth/me").catch(() => null),
    ]);
    if (meRes?.data?.user) {
      setUser(meRes.data.user);
      await cargarDatosPrivados(meRes.data.user, clasesPub);
    } else {
      localStorage.removeItem("cg_token");
      setUser(null);
      limpiarEstadoPrivado();
      setVista("public");
    }
  }, [cargarPortadaPublica, cargarDatosPrivados, limpiarEstadoPrivado]);

  useEffect(() => {
    const iniciar = async () => {
      const token = localStorage.getItem("cg_token");
      if (!token) {
        await cargarPortadaPublica();
        setCargando(false);
        return;
      }
      const [clasesPub, meRes] = await Promise.all([
        cargarPortadaPublica(),
        api.get("/auth/me").catch(() => null),
      ]);
      if (meRes?.data?.user) {
        setUser(meRes.data.user);
        setVista("panel");
        await cargarDatosPrivados(meRes.data.user, clasesPub);
      } else {
        localStorage.removeItem("cg_token");
      }
      setCargando(false);
    };
    iniciar();
  }, [cargarPortadaPublica, cargarDatosPrivados]);

  const handleLoginSuccess = async (usuarioLogueado) => {
    limpiarEstadoPrivado();
    setUser(usuarioLogueado);
    setVista("panel");
    await cargarDatosPrivados(usuarioLogueado, publicClasses);
    notificar(`¡Bienvenido/a, ${usuarioLogueado.name}!`);
  };

  const handleLogout = () => {
    localStorage.removeItem("cg_token");
    setUser(null);
    limpiarEstadoPrivado();
    setVista("public");
    notificar("Sesión cerrada");
  };

  const gallery =
    Array.isArray(siteConfig?.heroGallery) && siteConfig.heroGallery.length > 0
      ? siteConfig.heroGallery
      : [
          { url: "/frente-cerca.jpg", caption: "CG Center Gym · Av. Roca 523" },
          { url: "/frente-intermedio.jpg", caption: "Sala de Musculación" },
          { url: "/frente-lejos.jpg", caption: "Instalaciones Completas" },
        ];

  const isCarousel = gallery.length >= 2;
  const safeIndex = slideIndex >= gallery.length ? 0 : slideIndex;

  useEffect(() => {
    if (!isCarousel || vista !== "public") return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % gallery.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [isCarousel, gallery.length, vista]);

  const heroTitle = siteConfig?.heroTitle || "COMENZÁ AHORA EL CAMBIO";
  const heroSubtitle =
    siteConfig?.heroSubtitle ||
    "Sala completa de musculación con instructores incluidos todo el día, clases grupales de Funcional, duchas equipadas y rutinas digitales con foto de cada máquina.";
  const address = siteConfig?.address || "Av. Roca 523 · San Miguel de Tucumán";
  const hoursWeekdays = siteConfig?.hoursWeekdays || "06:00 a 00:00 hs";
  const hoursSaturday = siteConfig?.hoursSaturday || "09:00 a 21:00 hs";
  const logoUrl = siteConfig?.logoUrl || "/logo-cg.png";
  const instagramUrl = String(siteConfig?.instagramUrl || "").trim();
  const whatsappLimpio = String(siteConfig?.whatsappNumber || "").replace(
    /\D/g,
    "",
  );
  const whatsappHref = whatsappLimpio
    ? `https://wa.me/${whatsappLimpio.startsWith("54") ? whatsappLimpio : `549${whatsappLimpio}`}`
    : "";
  const plans =
    Array.isArray(siteConfig?.plans) && siteConfig.plans.length > 0
      ? siteConfig.plans
      : PLANES_DEFAULT;

  const publicNotices = [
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

  // Portada pública usa publicClasses; paneles autenticados priorizan classes (con dateBookings)
  const clasesPublicas = publicClasses.length > 0 ? publicClasses : classes;
  const clasesPanel = classes.length > 0 ? classes : publicClasses;

  if (cargando) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200 flex items-center justify-center">
        <div className="text-center space-y-3">
          <Dumbbell className="w-10 h-10 text-lime-400 animate-bounce mx-auto" />
          <div className="text-sm font-black tracking-wide">
            Cargando CG Center Gym...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] bg-lime-400 text-zinc-950 font-black text-xs px-4 py-3 rounded-2xl shadow-2xl border border-lime-300">
          {toast}
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <ImageLightboxModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />

      {user && vista === "panel" && <DailyWelcomeBanner user={user} />}

      <header className="sticky top-0 z-30 bg-zinc-950/90 backdrop-blur border-b border-zinc-800/80">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setVista("public")}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <img
              src={logoUrl}
              alt="CG Center Gym"
              className="w-10 h-10 rounded-full object-cover border border-zinc-700"
            />
            <div>
              <div className="font-black text-white text-sm tracking-tight">
                CG CENTER <span className="text-lime-400">GYM</span>
              </div>
              <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-lime-400 shrink-0" />
                <span className="truncate max-w-[200px] sm:max-w-none">
                  {address}
                </span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {instagramUrl && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Instagram CG Center Gym"
                className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-pink-400 transition"
              >
                <Instagram className="w-4 h-4" />
              </a>
            )}
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                title="WhatsApp CG Center Gym"
                className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-emerald-400 transition"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
            )}

            <button
              type="button"
              onClick={() => setLightMode((prev) => !prev)}
              className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              title={
                lightMode ? "Cambiar a Modo Oscuro" : "Cambiar a Modo Claro"
              }
            >
              {lightMode ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden sm:inline">Oscuro</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Claro</span>
                </>
              )}
            </button>

            <InstallAppButton logoUrl={logoUrl} />

            {user ? (
              <>
                {vista === "panel" ? (
                  <button
                    type="button"
                    onClick={() => setVista("public")}
                    className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5 text-lime-400" />
                    <span>Inicio</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVista("panel")}
                    className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Mi Panel</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="bg-zinc-900 hover:bg-red-500/20 border border-zinc-800 hover:border-red-500/40 text-zinc-300 hover:text-red-300 font-bold text-xs px-3 py-2 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Ingresar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {vista === "public" || !user ? (
        <main className="max-w-6xl mx-auto px-4 py-8 space-y-12 flex-1 w-full">
          {publicNotices.length > 0 && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {publicNotices.map((notice) => {
                const estilo = NOTICE_STYLES[notice.type] || NOTICE_STYLES.sky;
                return (
                  <div
                    key={notice._id}
                    className={`rounded-3xl p-5 border ${estilo} space-y-1`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {notice.badge && (
                        <span className="text-[11px] font-black uppercase tracking-wider">
                          {notice.badge}
                        </span>
                      )}
                      {notice.price && (
                        <span className="text-xs font-black bg-zinc-950/70 text-white px-2.5 py-0.5 rounded-full">
                          {notice.price}
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-black text-white">
                      {notice.title}
                    </h2>
                    {notice.subtitle && (
                      <p className="text-xs text-zinc-200">{notice.subtitle}</p>
                    )}
                    {(notice.eventDate || notice.eventTime) && (
                      <div className="text-[11px] text-zinc-300 pt-1 font-semibold">
                        {notice.eventDate
                          ? `Fecha: ${formatearFecha(notice.eventDate)} `
                          : ""}
                        {notice.eventTime ? `· ${notice.eventTime} hs` : ""}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border bg-lime-400/15 text-lime-400 border-lime-400/30">
                <Flame className="w-3.5 h-3.5" /> Musculación · Funcional ·
                Duchas
              </span>

              <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight tracking-tight">
                {heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                {heroSubtitle}
              </p>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5">
                  <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-lime-400" /> Lunes a
                    Viernes
                  </div>
                  <div className="font-bold text-white text-sm mt-1">
                    {hoursWeekdays}
                  </div>
                </div>
                <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5">
                  <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-lime-400" /> Sábados
                  </div>
                  <div className="font-bold text-white text-sm mt-1">
                    {hoursSaturday}
                  </div>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() =>
                    user ? setVista("panel") : setAuthModalOpen(true)
                  }
                  className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-sm px-6 py-3.5 rounded-2xl inline-flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {user
                      ? "Entrar a Mi Panel de Socio"
                      : "Ingresar con mi DNI / Hacerme Socio"}
                  </span>
                </button>
              </div>
            </div>

            <div className="relative w-full h-72 sm:h-96 rounded-3xl overflow-hidden border border-zinc-800 bg-zinc-900 shadow-2xl">
              {gallery.map((foto, idx) => (
                <div
                  key={foto._id || idx}
                  className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                    idx === safeIndex
                      ? "opacity-100 z-10"
                      : "opacity-0 z-0 pointer-events-none"
                  }`}
                >
                  <img
                    src={foto.url}
                    alt={foto.caption || "CG Center Gym"}
                    className="w-full h-full object-cover"
                  />
                  {foto.caption && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-10">
                      <span className="text-xs sm:text-sm font-bold text-white">
                        {foto.caption}
                      </span>
                    </div>
                  )}
                </div>
              ))}

              {isCarousel && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIndex(
                        (prev) => (prev - 1 + gallery.length) % gallery.length,
                      )
                    }
                    aria-label="Anterior"
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIndex((prev) => (prev + 1) % gallery.length)
                    }
                    aria-label="Siguiente"
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <div className="absolute bottom-3.5 right-4 z-20 flex items-center gap-1.5">
                    {gallery.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
                        aria-label={`Foto ${idx + 1}`}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === safeIndex
                            ? "w-6 bg-lime-400"
                            : "w-2 bg-white/50 hover:bg-white/80"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          {plans.length > 0 && (
            <section className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-white">
                  Planes y Abonos
                </h2>
                <p className="text-xs text-zinc-400">
                  Pagando tu cuota al día sumás puntos automáticos para canjear
                  premios en el gimnasio.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {plans.map((plan, idx) => (
                  <div
                    key={plan._id || idx}
                    className={`rounded-3xl p-5 border space-y-2 ${
                      plan.highlight
                        ? "border-lime-400 bg-lime-400/10"
                        : "bg-zinc-900/80 border-zinc-800"
                    }`}
                  >
                    <div className="font-bold text-white text-base">
                      {plan.name}
                    </div>
                    <div className="text-2xl font-black text-lime-400">
                      {plan.price}
                    </div>
                    <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                      <span>{plan.detail || plan.subtitle}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {clasesPublicas.length > 0 && (
            <section className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-lime-400" /> Clases Grupales
                </h2>
                <p className="text-xs text-zinc-400">
                  Reservá tu lugar por fecha desde tu panel de socio.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 items-start">
                {DIAS_GRILLA.map((dia) => {
                  const clasesDelDia = clasesPublicas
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
        </main>
      ) : (
        <main className="max-w-6xl mx-auto px-4 pt-6 pb-12 flex-1 w-full">
          {user.role === "client" && (
            <ClientView
              user={user}
              siteConfig={siteConfig}
              machines={machines}
              classes={clasesPanel}
              routines={routines}
              ranking={ranking}
              posts={posts}
              products={products}
              messages={messages}
              challengesData={challengesData}
              onRefresh={refrescarTodoYUsuario}
              onPreviewImage={setPreviewImage}
              notificar={notificar}
            />
          )}

          {user.role === "trainer" && (
            <TrainerView
              user={user}
              siteConfig={siteConfig}
              machines={machines}
              classes={clasesPanel}
              routines={routines}
              staffUsers={staffUsers}
              posts={posts}
              messages={messages}
              staffChatMessages={staffChatMessages}
              onRefresh={refrescarTodoYUsuario}
              onPreviewImage={setPreviewImage}
              notificar={notificar}
            />
          )}

          {user.role === "employee" && (
            <EmployeeView
              user={user}
              siteConfig={siteConfig}
              hasActiveChallenge={Boolean(
                challengesData?.hasActiveChallenge ||
                siteConfig?.hasActiveChallenge,
              )}
              machines={machines}
              classes={clasesPanel}
              routines={routines}
              staffUsers={staffUsers}
              products={products}
              posts={posts}
              messages={messages}
              staffChatMessages={staffChatMessages}
              onRefresh={refrescarTodoYUsuario}
              onPreviewImage={setPreviewImage}
              notificar={notificar}
            />
          )}

          {user.role === "maintenance" && (
            <MaintenanceView
              user={user}
              siteConfig={siteConfig}
              machines={machines}
              classes={clasesPanel}
              staffUsers={staffUsers}
              posts={posts}
              routines={routines}
              staffChatMessages={staffChatMessages}
              onRefresh={refrescarTodoYUsuario}
              onPreviewImage={setPreviewImage}
              notificar={notificar}
            />
          )}

          {user.role === "admin" && (
            <AdminView
              user={user}
              siteConfig={siteConfig}
              classes={clasesPanel}
              staffUsers={staffUsers}
              products={products}
              transactions={transactions}
              posts={posts}
              machines={machines}
              messages={messages}
              routines={routines}
              staffChatMessages={staffChatMessages}
              challengesData={challengesData}
              feedbackList={feedbackList}
              onRefresh={refrescarTodoYUsuario}
              onPreviewImage={setPreviewImage}
              notificar={notificar}
            />
          )}

          {user.role === "superadmin" && (
            <SuperAdminView
              siteConfig={siteConfig}
              staffUsers={staffUsers}
              auditData={auditData}
              machines={machines}
              onRefresh={refrescarTodoYUsuario}
              onPreviewImage={setPreviewImage}
              notificar={notificar}
            />
          )}
        </main>
      )}

      <footer className="border-t border-zinc-900 py-6 text-center text-xs text-zinc-500 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4">
        <span className="inline-flex items-center gap-1">
          <Dumbbell className="w-4 h-4 text-lime-400" />
          CG Center Gym · {address}
        </span>
        <span className="hidden sm:inline text-zinc-700">|</span>
        <TermsModal />
      </footer>
    </div>
  );
}
