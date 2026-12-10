import { useState } from "react";
import {
  Dumbbell,
  Calendar,
  Users,
  Trophy,
  MessageSquare,
  Star,
  Award,
  ThumbsUp,
  Send,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  Plus,
  Menu,
  X,
} from "lucide-react";
import MachineRoutineBuilder from "../components/MachineRoutineBuilder";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import api from "../services/api";

const DIAS_POR_INDICE = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const MESES_NOMBRE = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const claseAplicaEnFecha = (cls, dateStr) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const nombreDia = DIAS_POR_INDICE[dt.getDay()];
  if (!nombreDia || nombreDia === "Domingo") return false;
  if (cls.dayOfWeek !== nombreDia) return false;

  if (cls.recurrenceType === "once" && cls.startDate) {
    return cls.startDate === dateStr;
  }
  if (cls.startDate && dateStr < cls.startDate) return false;
  if (cls.endDate && dateStr > cls.endDate && cls.recurrenceType !== "annual") {
    return false;
  }
  return true;
};

export default function ClientView({
  user,
  machines = [],
  classes = [],
  routines = [],
  ranking = [],
  posts = [],
  messages = [],
  challengesData = {},
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [tab, setTab] = useState("rutinas");
  const [menuMovil, setMenuMovil] = useState(false);
  const [mostrarConstructor, setMostrarConstructor] = useState(false);

  // Calendario mensual de inscripción por fecha exacta
  const hoy = new Date();
  const [calYear, setCalYear] = useState(hoy.getFullYear());
  const [calMonth, setCalMonth] = useState(hoy.getMonth());
  const [selectedDate, setSelectedDate] = useState(toDateStr(hoy));

  // Muro social 24 hs
  const [postContent, setPostContent] = useState("");
  const [postImage, setPostImage] = useState(null);
  const [posting, setPosting] = useState(false);

  // Ranking período
  const [rankingPeriod, setRankingPeriod] = useState("monthly");

  // Consultas a Recepción y Buzón
  const [consultaTexto, setConsultaTexto] = useState("");
  const [fbCategory, setFbCategory] = useState("sugerencia");
  const [fbMessage, setFbMessage] = useState("");
  const [fbAnonymous, setFbAnonymous] = useState(false);

  const handleSaveSelfRoutine = async (payload) => {
    try {
      await api.post("/routines", payload);
      setMostrarConstructor(false);
      notificar("¡Tu rutina personalizada quedó guardada!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo guardar la rutina");
    }
  };

  const handleToggleReservaFecha = async (classId) => {
    try {
      const { data } = await api.post(`/classes/${classId}/toggle-book`, {
        dateStr: selectedDate,
      });
      notificar(
        data.action === "booked"
          ? "¡Lugar reservado para esa fecha! (+15 pts)"
          : "Reserva cancelada",
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo procesar la reserva");
    }
  };

  const handleCrearPost = async (e) => {
    e.preventDefault();
    if (!postContent.trim()) return;
    setPosting(true);
    try {
      const fd = new FormData();
      fd.append("content", postContent.trim());
      if (postImage) fd.append("imagen", postImage);
      await api.post("/community/posts", fd);
      setPostContent("");
      setPostImage(null);
      notificar("¡Publicado en el muro por 24 hs! (+20 pts)");
      onRefresh();
    } catch {
      notificar("Error al publicar");
    } finally {
      setPosting(false);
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

  const handleEnviarConsulta = async (e) => {
    e.preventDefault();
    if (!consultaTexto.trim()) return;
    try {
      await api.post("/community/messages", {
        targetRole: "employee",
        body: consultaTexto.trim(),
      });
      setConsultaTexto("");
      notificar("Consulta enviada a Recepción (activa por 24 hs)");
      onRefresh();
    } catch {
      notificar("No se pudo enviar la consulta");
    }
  };

  const handleEnviarBuzon = async (e) => {
    e.preventDefault();
    if (!fbMessage.trim()) return;
    try {
      await api.post("/ops/feedback", {
        category: fbCategory,
        message: fbMessage.trim(),
        isAnonymous: fbAnonymous,
      });
      setFbMessage("");
      notificar("¡Gracias! Tu mensaje fue enviado a Administración.");
    } catch {
      notificar("No se pudo enviar el mensaje");
    }
  };

  // Calendario del mes
  const primerDiaMes = new Date(calYear, calMonth, 1).getDay();
  const totalDiasMes = new Date(calYear, calMonth + 1, 0).getDate();
  const celdasCalendario = [];
  for (let i = 0; i < primerDiaMes; i += 1) celdasCalendario.push(null);
  for (let d = 1; d <= totalDiasMes; d += 1) {
    celdasCalendario.push(new Date(calYear, calMonth, d));
  }

  const cambiarMes = (delta) => {
    const nuevo = new Date(calYear, calMonth + delta, 1);
    setCalYear(nuevo.getFullYear());
    setCalMonth(nuevo.getMonth());
  };

  const clasesDelDiaElegido = classes
    .filter((c) => claseAplicaEnFecha(c, selectedDate))
    .sort((a, b) =>
      (a.startTime || "00:00").localeCompare(b.startTime || "00:00"),
    );

  const rankingOrdenado = [...ranking].sort(
    (a, b) =>
      (b.points?.[rankingPeriod] || 0) - (a.points?.[rankingPeriod] || 0),
  );

  const TABS_SOCIO = [
    { id: "rutinas", label: "Mis Rutinas", icon: Dumbbell },
    { id: "clases", label: "Reservar Clases", icon: Calendar },
    { id: "comunidad", label: "Comunidad (24 hs)", icon: Users },
    { id: "ranking", label: "Ranking y Premios", icon: Trophy },
    { id: "consultas", label: "Consultas y Buzón", icon: MessageSquare },
  ];

  return (
    <div className="space-y-5">
      {/* Tarjeta de Estado de Cuota y Puntos del Socio */}
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase text-lime-400">
              {user.membership?.plan || "Pase Libre Mensual"}
            </div>
            <h2 className="text-xl font-black text-white mt-0.5">
              ¡Hola {user.name}!
            </h2>
            <div className="text-xs text-zinc-400 mt-0.5">
              Vencimiento de cuota:{" "}
              <strong className="text-zinc-200">
                {user.membership?.dueDate
                  ? new Date(user.membership.dueDate).toLocaleDateString(
                      "es-AR",
                    )
                  : "Consultá en recepción"}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-zinc-950 border border-lime-400/40 rounded-2xl px-4 py-2.5 text-center">
              <div className="text-[10px] uppercase font-bold text-zinc-400">
                Puntos Canjeables
              </div>
              <div className="text-2xl font-black text-lime-400">
                {user.points?.redeemable ?? 0}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMenuMovil(!menuMovil)}
              className="md:hidden bg-lime-400 text-zinc-950 font-black text-xs px-3.5 py-3 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              {menuMovil ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
              <span>Menú</span>
            </button>
          </div>
        </div>

        {/* Alertas de saldo pendiente o saldo a favor */}
        {(user.membership?.balanceDue || 0) > 0 && (
          <div className="bg-amber-500/15 border border-amber-500/40 rounded-2xl p-3 text-xs text-amber-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Tenés un saldo pendiente de{" "}
              <strong>
                ${user.membership.balanceDue.toLocaleString("es-AR")}
              </strong>{" "}
              de tu cuota actual.
            </span>
          </div>
        )}

        {(user.membership?.creditBalance || 0) > 0 && (
          <div className="bg-sky-500/15 border border-sky-500/40 rounded-2xl p-3 text-xs text-sky-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              Tenés un saldo a favor de{" "}
              <strong>
                ${user.membership.creditBalance.toLocaleString("es-AR")}
              </strong>{" "}
              para tu próxima cuota.
            </span>
          </div>
        )}

        {/* Premios ganados en desafíos */}
        {(challengesData?.myWins || []).map((win) => (
          <div
            key={win._id}
            className="bg-amber-400/15 border border-amber-400/50 rounded-2xl p-3 text-xs text-amber-200 flex items-center gap-2"
          >
            <Award className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              🏆 <strong>¡Ganaste {win.title}!</strong> Tu premio:{" "}
              <strong>{win.prize}</strong>. Retiralo en recepción.
            </span>
          </div>
        ))}
      </div>

      {/* Menú móvil */}
      {menuMovil && (
        <div className="md:hidden bg-zinc-900 border border-lime-400/40 rounded-2xl p-2 space-y-1.5">
          {TABS_SOCIO.map((t) => {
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
      <div className="hidden md:grid md:grid-cols-5 gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_SOCIO.map((t) => {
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
          PESTAÑA 1: MIS RUTINAS CON FOTO DE CADA MÁQUINA
         ========================================================= */}
      {tab === "rutinas" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-base">
              Tus Rutinas Activas ({routines.length})
            </h3>
            <button
              type="button"
              onClick={() => setMostrarConstructor(!mostrarConstructor)}
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {mostrarConstructor ? "Cerrar Constructor" : "Armar Mi Rutina"}
            </button>
          </div>

          {mostrarConstructor && (
            <MachineRoutineBuilder
              machines={machines}
              isClientSelf={true}
              onSaveRoutine={handleSaveSelfRoutine}
              onPreviewImage={onPreviewImage}
            />
          )}

          {routines.length === 0 ? (
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-400">
              Todavía no tenés rutinas asignadas. Podés pedirle una a los
              profesores en sala o armar la tuya tocando{" "}
              <strong>Armar Mi Rutina</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {routines.map((rut) => (
                <div
                  key={rut._id}
                  className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
                >
                  <div>
                    <div className="font-black text-white text-base">
                      {rut.title}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {rut.exercises?.length || 0} ejercicios · Tocá la foto
                      para ver la máquina en grande
                    </div>
                  </div>

                  <div className="space-y-2">
                    {(rut.exercises || []).map((ex, idx) => (
                      <div
                        key={idx}
                        className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {ex.machineImage?.url && (
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewImage?.({
                                  url: ex.machineImage.url,
                                  title: ex.name,
                                })
                              }
                              className="relative w-14 h-14 rounded-xl overflow-hidden border border-zinc-700 shrink-0 cursor-pointer group"
                            >
                              <img
                                src={ex.machineImage.url}
                                alt={ex.name}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white">
                                <Eye className="w-4 h-4" />
                              </span>
                            </button>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-white text-xs truncate">
                              {ex.name}
                            </div>
                            <div className="text-xs text-lime-400 font-bold mt-0.5">
                              {ex.sets} series × {ex.reps} reps
                              {ex.weight ? ` · ${ex.weight}` : ""}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 2: CALENDARIO MENSUAL DE RESERVA DE CLASES
         ========================================================= */}
      {tab === "clases" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-zinc-900/85 border border-zinc-800 rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => cambiarMes(-1)}
                className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-lime-400 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="font-black text-white text-base">
                {MESES_NOMBRE[calMonth]} {calYear}
              </div>
              <button
                type="button"
                onClick={() => cambiarMes(1)}
                className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-lime-400 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-zinc-500">
              <span>Dom</span>
              <span>Lun</span>
              <span>Mar</span>
              <span>Mié</span>
              <span>Jue</span>
              <span>Vie</span>
              <span>Sáb</span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {celdasCalendario.map((fechaObj, idx) => {
                if (!fechaObj) return <div key={`empty-${idx}`} />;
                const fStr = toDateStr(fechaObj);
                const esDomingo = fechaObj.getDay() === 0;
                const tieneClases = classes.some((c) =>
                  claseAplicaEnFecha(c, fStr),
                );
                const estoyAnotado = classes.some((c) =>
                  (c.dateBookings || []).some(
                    (b) =>
                      b.date === fStr && (b.user?._id || b.user) === user._id,
                  ),
                );
                const seleccionado = fStr === selectedDate;

                return (
                  <button
                    key={fStr}
                    type="button"
                    disabled={esDomingo}
                    onClick={() => setSelectedDate(fStr)}
                    className={`h-11 rounded-xl flex flex-col items-center justify-center text-xs font-bold transition cursor-pointer ${
                      esDomingo
                        ? "bg-zinc-950/40 text-zinc-700 cursor-not-allowed"
                        : seleccionado
                          ? "bg-lime-400 text-zinc-950 font-black"
                          : estoyAnotado
                            ? "bg-emerald-500/20 border border-emerald-400 text-emerald-200"
                            : "bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-zinc-200"
                    }`}
                  >
                    <span>{fechaObj.getDate()}</span>
                    {tieneClases && !esDomingo && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          seleccionado ? "bg-zinc-950" : "bg-lime-400"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 bg-zinc-900/85 border border-zinc-800 rounded-3xl p-5 space-y-4">
            <div>
              <div className="text-xs font-bold uppercase text-lime-400">
                Clases del {selectedDate.split("-").reverse().join("/")}
              </div>
              <h3 className="font-black text-white text-base mt-0.5">
                Reservá tu lugar (+15 pts por clase)
              </h3>
            </div>

            {clasesDelDiaElegido.length === 0 ? (
              <div className="text-xs text-zinc-500 py-8 text-center">
                No hay clases grupales programadas para este día. Sala de
                musculación libre todo el día.
              </div>
            ) : (
              <div className="space-y-3">
                {clasesDelDiaElegido.map((cls) => {
                  const inscriptosFecha = (cls.dateBookings || []).filter(
                    (b) => b.date === selectedDate,
                  );
                  const yaReserve = inscriptosFecha.some(
                    (b) => (b.user?._id || b.user) === user._id,
                  );

                  return (
                    <div
                      key={cls._id}
                      className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-black text-lime-400 flex items-center gap-2">
                          <span>{cls.startTime} hs</span>
                          {cls.price && (
                            <span className="bg-amber-400/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full text-[10px]">
                              {cls.price}
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-white text-sm">
                          {cls.title}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          Profe: {cls.trainer?.name || "Staff CG"} · Cupos:{" "}
                          {inscriptosFecha.length}/{cls.maxCapacity}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleReservaFecha(cls._id)}
                        className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${
                          yaReserve
                            ? "bg-red-500/20 border border-red-500/40 text-red-300"
                            : "bg-lime-400 hover:bg-lime-300 text-zinc-950"
                        }`}
                      >
                        {yaReserve ? "Cancelar reserva" : "Reservar (+15 pts)"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 3: COMUNIDAD (24 HS)
         ========================================================= */}
      {tab === "comunidad" && (
        <div className="max-w-2xl mx-auto space-y-4">
          <form
            onSubmit={handleCrearPost}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
          >
            <textarea
              rows={2}
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Compartí tu entrenamiento de hoy y sumá +20 puntos (se borra solo en 24 hs)..."
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl p-3 text-sm outline-none resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-lime-400 bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl cursor-pointer">
                <ImageIcon className="w-4 h-4" />
                <span>{postImage ? postImage.name : "Subir Foto"}</span>
                <input
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="hidden"
                  onChange={(e) => setPostImage(e.target.files?.[0] || null)}
                />
              </label>

              <button
                type="submit"
                disabled={posting}
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
              >
                {posting ? "Publicando..." : "Publicar (+20 pts)"}
              </button>
            </div>
          </form>

          {posts.map((p) => (
            <div
              key={p._id}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
            >
              <div className="font-bold text-sm text-white">
                {p.author?.name}
              </div>
              <p className="text-sm text-zinc-200">{p.content}</p>
              {p.image?.url && (
                <img
                  src={p.image.url}
                  alt="Post"
                  className="w-full max-h-72 object-cover rounded-xl border border-zinc-800"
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
          ))}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 4: RANKING Y DESAFÍOS
         ========================================================= */}
      {tab === "ranking" && (
        <div className="space-y-4">
          {(challengesData?.activeChallenges || []).map((ch) => (
            <div
              key={ch._id}
              className="bg-lime-400/10 border border-lime-400/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-black text-white text-sm">{ch.title}</div>
                <div className="text-lime-300">Premio: {ch.prize}</div>
              </div>
              <div className="text-zinc-300">
                Cierra:{" "}
                <strong>
                  {new Date(ch.endDate).toLocaleDateString("es-AR")}
                </strong>
              </div>
            </div>
          ))}

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Star className="w-4 h-4 text-lime-400" /> Tabla de Posiciones
              </h3>
              <div className="flex gap-1.5">
                {[
                  { id: "weekly", label: "Semanal" },
                  { id: "monthly", label: "Mensual" },
                  { id: "annual", label: "Anual" },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRankingPeriod(p.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                      rankingPeriod === p.id
                        ? "bg-lime-400 text-zinc-950"
                        : "bg-zinc-950 text-zinc-400 border border-zinc-800"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-zinc-800">
              {rankingOrdenado.slice(0, 20).map((r, idx) => {
                const esYo = r._id === user._id;
                return (
                  <div
                    key={r._id}
                    className={`py-3 flex items-center justify-between text-xs ${
                      esYo ? "text-lime-400 font-black" : "text-zinc-200"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center font-black">
                        #{idx + 1}
                      </span>
                      <span>
                        {r.name} {esYo ? "(Vos)" : ""}
                      </span>
                    </div>
                    <span className="font-bold">
                      {r.points?.[rankingPeriod] || 0} pts
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 5: CONSULTAS A RECEPCIÓN Y BUZÓN DE SUGERENCIAS
         ========================================================= */}
      {tab === "consultas" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="font-bold text-white text-base">
                Consulta Rápida a Recepción
              </h3>
              <p className="text-xs text-zinc-400">
                Consultá horarios, cuotas o clases (el hilo dura 24 hs).
              </p>
            </div>

            <form onSubmit={handleEnviarConsulta} className="flex gap-2">
              <input
                type="text"
                value={consultaTexto}
                onChange={(e) => setConsultaTexto(e.target.value)}
                placeholder="Escribí tu consulta..."
                className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                className="bg-lime-400 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Enviar
              </button>
            </form>

            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {messages.map((m) => (
                <div
                  key={m._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-1.5"
                >
                  <div className="text-zinc-200">{m.body}</div>
                  {m.replies?.map((rep, i) => (
                    <div
                      key={i}
                      className="pl-3 border-l-2 border-lime-400 text-lime-300"
                    >
                      <strong>{rep.sender?.name || "Recepción"}:</strong>{" "}
                      {rep.body}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleEnviarBuzon}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
          >
            <div>
              <h3 className="font-bold text-white text-base">
                Buzón Directo a Administración
              </h3>
              <p className="text-xs text-zinc-400">
                Dejá tu sugerencia o comentario (podés hacerlo de forma
                anónima).
              </p>
            </div>

            <select
              value={fbCategory}
              onChange={(e) => setFbCategory(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
            >
              <option value="sugerencia">Sugerencia de mejora</option>
              <option value="felicitacion">Felicitación al equipo</option>
              <option value="queja">Reclamo / Queja</option>
            </select>

            <textarea
              rows={3}
              required
              value={fbMessage}
              onChange={(e) => setFbMessage(e.target.value)}
              placeholder="Escribí tu mensaje para Administración..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs outline-none resize-none"
            />

            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={fbAnonymous}
                onChange={(e) => setFbAnonymous(e.target.checked)}
                className="accent-lime-400"
              />
              Enviar de forma anónima
            </label>

            <button
              type="submit"
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
            >
              Enviar al Buzón
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
