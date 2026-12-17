import { useState, useEffect } from "react";
import {
  MapPin,
  Clock,
  CheckCircle2,
  Dumbbell,
  Calendar,
  ArrowRight,
  Flame,
  ChevronLeft,
  ChevronRight,
  Instagram,
  MessageCircle,
} from "lucide-react";
import InstallAppButton from "./InstallAppButton";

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

const TEMAS = {
  lime: {
    bg: "bg-lime-400",
    hoverBg: "hover:bg-lime-300",
    text: "text-lime-400",
    border: "border-lime-400/40",
    badge: "bg-lime-400/15 text-lime-400 border-lime-400/30",
    highlightCard: "border-lime-400 bg-lime-400/10",
  },
  sky: {
    bg: "bg-sky-400",
    hoverBg: "hover:bg-sky-300",
    text: "text-sky-400",
    border: "border-sky-400/40",
    badge: "bg-sky-400/15 text-sky-400 border-sky-400/30",
    highlightCard: "border-sky-400 bg-sky-400/10",
  },
  amber: {
    bg: "bg-amber-400",
    hoverBg: "hover:bg-amber-300",
    text: "text-amber-400",
    border: "border-amber-400/40",
    badge: "bg-amber-400/15 text-amber-400 border-amber-400/30",
    highlightCard: "border-amber-400 bg-amber-400/10",
  },
  emerald: {
    bg: "bg-emerald-400",
    hoverBg: "hover:bg-emerald-300",
    text: "text-emerald-400",
    border: "border-emerald-400/40",
    badge: "bg-emerald-400/15 text-emerald-400 border-emerald-400/30",
    highlightCard: "border-emerald-400 bg-emerald-400/10",
  },
  rose: {
    bg: "bg-rose-500",
    hoverBg: "hover:bg-rose-400",
    text: "text-rose-400",
    border: "border-rose-500/40",
    badge: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    highlightCard: "border-rose-500 bg-rose-500/10",
  },
};

export default function PublicLanding({
  config,
  publicClasses = [],
  user,
  onGoLogin,
  onGoPanel,
}) {
  const tema = TEMAS[config?.themeColor] || TEMAS.lime;

  const heroTitle = config?.heroTitle || "COMENZÁ AHORA EL CAMBIO";
  const heroSubtitle =
    config?.heroSubtitle ||
    "Sala completa de musculación con instructores incluidos todo el día, clases grupales de Funcional, duchas equipadas y rutinas digitales con foto de cada máquina.";
  const address = config?.address || "Av. Roca 523 · San Miguel de Tucumán";
  const weekdays = config?.hoursWeekdays || "06:00 a 00:00 hs";
  const saturday = config?.hoursSaturday || "09:00 a 21:00 hs";
  const logoUrl = config?.logoUrl || "/logo-cg.png";
  const instagramUrl = String(config?.instagramUrl || "").trim();
  const whatsappLimpio = String(config?.whatsappNumber || "").replace(
    /\D/g,
    "",
  );
  const whatsappHref = whatsappLimpio
    ? `https://wa.me/${whatsappLimpio.startsWith("54") ? whatsappLimpio : `549${whatsappLimpio}`}`
    : "";

  const gallery =
    Array.isArray(config?.heroGallery) && config.heroGallery.length > 0
      ? config.heroGallery
      : [
          { url: "/frente-cerca.jpg", caption: "CG Center Gym · Av. Roca 523" },
          { url: "/frente-intermedio.jpg", caption: "Frente Principal" },
          { url: "/frente-lejos.jpg", caption: "Instalaciones" },
        ];

  const isCarousel = gallery.length >= 2;
  const [slideIndex, setSlideIndex] = useState(0);
  const safeIndex = slideIndex >= gallery.length ? 0 : slideIndex;

  useEffect(() => {
    if (!isCarousel) return;
    const interval = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % gallery.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [isCarousel, gallery.length]);

  const cartelesActivos = [
    ...(config?.announcementBanner?.active && config?.announcementBanner?.title
      ? [
          {
            _id: "legacy-banner",
            type: config.announcementBanner.type || "lime",
            badge: config.announcementBanner.badge,
            title: config.announcementBanner.title,
            subtitle: config.announcementBanner.subtitle,
            price: "",
            eventDate: "",
            eventTime: "",
          },
        ]
      : []),
    ...(config?.specialClassPromo?.active && config?.specialClassPromo?.title
      ? [
          {
            _id: "legacy-promo",
            type: "amber",
            badge: "Clase Especial",
            title: config.specialClassPromo.title,
            subtitle: config.specialClassPromo.schedule,
            price: config.specialClassPromo.price,
            eventDate: "",
            eventTime: "",
          },
        ]
      : []),
    ...(config?.publicNotices || []),
  ];

  const estiloCartel = (tipo) => {
    if (tipo === "red") return "bg-red-500/15 border-red-500/40 text-red-200";
    if (tipo === "amber")
      return "bg-amber-400/15 border-amber-400/40 text-amber-200";
    if (tipo === "sky") return "bg-sky-500/15 border-sky-400/40 text-sky-200";
    return "bg-lime-400/15 border-lime-400/40 text-lime-200";
  };

  const plans = config?.plans || [];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Barra superior */}
      <header className="sticky top-0 z-30 bg-zinc-950/90 backdrop-blur border-b border-zinc-800/80">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={logoUrl}
              alt="CG Center Gym"
              className="w-10 h-10 rounded-full object-cover border border-zinc-700"
            />
            <div>
              <div className="font-black text-white text-sm tracking-tight">
                CG CENTER GYM
              </div>
              <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                <MapPin className={`w-3 h-3 ${tema.text}`} /> {address}
              </div>
            </div>
          </div>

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
            <InstallAppButton logoUrl={logoUrl} />
            <button
              type="button"
              onClick={user ? onGoPanel : onGoLogin}
              className={`${tema.bg} ${tema.hoverBg} text-zinc-950 font-bold text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer`}
            >
              {user ? "Mi Panel" : "Ingresar"}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-12">
        {/* Carteles y Eventos Activos */}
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
                        {item.eventDate ? FORMATEAR_FECHA(item.eventDate) : ""}
                        {item.eventTime ? ` · ${item.eventTime} hs` : ""}
                      </span>
                    )}
                  </div>
                  <div className="font-black text-base text-white">
                    {item.title}
                  </div>
                  {item.subtitle && (
                    <div className="text-xs opacity-90">{item.subtitle}</div>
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

        {/* Hero Principal + Carrusel Inteligente */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-5">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${tema.badge}`}
            >
              <Flame className="w-3.5 h-3.5" /> Musculación · Funcional · Duchas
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
                  <Clock className={`w-3.5 h-3.5 ${tema.text}`} /> Lunes a
                  Viernes
                </div>
                <div className="font-bold text-white text-sm mt-1">
                  {weekdays}
                </div>
              </div>
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5">
                <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                  <Clock className={`w-3.5 h-3.5 ${tema.text}`} /> Sábados
                </div>
                <div className="font-bold text-white text-sm mt-1">
                  {saturday}
                </div>
              </div>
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
                          ? `w-6 ${tema.bg}`
                          : "w-2 bg-white/50 hover:bg-white/80"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        {/* Planes y Aranceles */}
        {plans.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-black text-white">
                Planes y Abonos
              </h2>
              <p className="text-xs text-zinc-400">
                Sumá puntos entrenando, reservando clases y participando en la
                comunidad para canjear premios.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {plans.map((plan, idx) => (
                <div
                  key={idx}
                  className={`rounded-3xl p-5 border space-y-2 ${
                    plan.highlight
                      ? tema.highlightCard
                      : "bg-zinc-900/80 border-zinc-800"
                  }`}
                >
                  <div className="font-bold text-white text-base">
                    {plan.name}
                  </div>
                  <div className={`text-2xl font-black ${tema.text}`}>
                    {plan.price}
                  </div>
                  {(plan.detail || plan.subtitle) && (
                    <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${tema.text} shrink-0`}
                      />
                      <span>{plan.detail || plan.subtitle}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Calendario Semanal en Columnas */}
        {publicClasses.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-2xl font-black text-white flex items-center gap-2">
              <Calendar className={`w-5 h-5 ${tema.text}`} /> Horarios de Clases
            </h2>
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
                      <span
                        className={`font-black text-xs uppercase tracking-wider ${tema.text}`}
                      >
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
                            className="bg-zinc-950/90 border border-zinc-800 rounded-xl p-3 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-xs font-black ${tema.text}`}
                              >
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

      <footer className="border-t border-zinc-900 py-6 text-center text-xs text-zinc-500">
        <Dumbbell className={`w-4 h-4 inline mr-1 ${tema.text}`} />
        CG Center Gym · {address}
      </footer>
    </div>
  );
}
