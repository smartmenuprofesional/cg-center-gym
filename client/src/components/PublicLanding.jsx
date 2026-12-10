import { useState, useEffect } from "react";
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
} from "lucide-react";

const DIAS_ORDENADOS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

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
  const weekdays = config?.gymHours?.weekdays || "06:00 a 00:00 hs";
  const saturday = config?.gymHours?.saturday || "09:00 a 21:00 hs";
  const logoUrl = config?.logoUrl || "/logo-cg.png";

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

  const ahora = new Date();
  const banner = config?.banner;
  const bannerVigente =
    banner?.active &&
    (!banner?.expiresAt || new Date(banner.expiresAt) > ahora);

  const specialNotice = config?.specialClassNotice;
  const specialVigente =
    specialNotice?.active &&
    (!specialNotice?.expiresAt || new Date(specialNotice.expiresAt) > ahora);

  const plans = config?.plans || [];

  // Agrupar clases de Lunes a Sábado y ordenar cada día cronológicamente por hora
  const grillaPorDia = DIAS_ORDENADOS.map((dia) => {
    const clasesDelDia = publicClasses
      .filter((c) => c.dayOfWeek === dia)
      .sort((a, b) =>
        (a.startTime || "00:00").localeCompare(b.startTime || "00:00"),
      );
    return { dia, clases: clasesDelDia };
  });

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

          <button
            type="button"
            onClick={user ? onGoPanel : onGoLogin}
            className={`${tema.bg} ${tema.hoverBg} text-zinc-950 font-bold text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer`}
          >
            {user ? "Mi Panel" : "Ingresar"}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-12">
        {/* Cartel dinámico de Feriados / Eventos (solo si está activo y no venció) */}
        {bannerVigente && (
          <div
            className={`rounded-3xl p-5 border ${
              banner.type === "closed"
                ? "bg-red-500/15 border-red-500/40"
                : `${tema.badge}`
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider">
              {banner.badge}
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white mt-1">
              {banner.title}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1">
              {banner.description}
            </p>
          </div>
        )}

        {/* Hero Principal + Carrusel */}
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

        {/* Aviso Clase Especial (Stretching u otra actividad) */}
        {specialVigente && (
          <section
            className={`bg-zinc-900/90 border ${tema.border} rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center ${tema.badge}`}
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-white text-sm sm:text-base">
                  {specialNotice.title}
                </div>
                <div className="text-xs text-zinc-400">
                  {specialNotice.schedule}
                </div>
              </div>
            </div>
            <span
              className={`text-xs font-bold px-3.5 py-1.5 rounded-xl border ${tema.badge}`}
            >
              {specialNotice.price
                ? specialNotice.price
                : "Incluido en tu pase"}
            </span>
          </section>
        )}

        {/* Planes y Aranceles */}
        {plans.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-black text-white">
                Planes y Abonos
              </h2>
              <p className="text-xs text-zinc-400">
                Pagando tu cuota al día sumás +100 puntos automáticos para
                canjear premios.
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
                  <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${tema.text} shrink-0`}
                    />
                    <span>{plan.subtitle}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* CALENDARIO SEMANAL DE CLASES (LUNES A SÁBADO ORDENADO POR HORA) */}
        {publicClasses.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-black text-white flex items-center gap-2">
                <Calendar className={`w-5 h-5 ${tema.text}`} /> Calendario
                Semanal de Clases
              </h2>
              <p className="text-xs text-zinc-400">
                Grilla organizada de Lunes a Sábado por horario.
              </p>
            </div>

            <div className="bg-zinc-900/85 border border-zinc-800 rounded-3xl overflow-hidden divide-y divide-zinc-800">
              {grillaPorDia.map(({ dia, clases }) => (
                <div
                  key={dia}
                  className="grid grid-cols-1 md:grid-cols-12 items-stretch"
                >
                  {/* Fila/Columna del Día */}
                  <div className="md:col-span-3 bg-zinc-950/80 px-5 py-4 flex items-center justify-between md:justify-start border-b md:border-b-0 md:border-r border-zinc-800">
                    <span
                      className={`font-black text-sm uppercase tracking-wider ${tema.text}`}
                    >
                      {dia}
                    </span>
                    <span className="md:hidden text-[11px] text-zinc-500">
                      {clases.length} {clases.length === 1 ? "clase" : "clases"}
                    </span>
                  </div>

                  {/* Columnas de Clases ordenadas cronológicamente por hora */}
                  <div className="md:col-span-9 p-3.5 flex flex-wrap gap-2.5 items-center">
                    {clases.length === 0 ? (
                      <span className="text-xs text-zinc-500 px-2">
                        Sala de musculación libre todo el día
                      </span>
                    ) : (
                      clases.map((cls) => (
                        <div
                          key={cls._id}
                          className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-2xl px-4 py-2.5 flex items-center gap-3"
                        >
                          <div
                            className={`text-xs font-black px-2.5 py-1 rounded-lg ${tema.badge}`}
                          >
                            {cls.startTime} hs
                          </div>
                          <div>
                            <div className="font-bold text-white text-sm flex items-center gap-2">
                              <span>{cls.title}</span>
                              {cls.price && (
                                <span className="text-[10px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full">
                                  {cls.price}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              {cls.trainer?.name || "Staff CG"}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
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
