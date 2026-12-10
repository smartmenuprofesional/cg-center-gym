import { useState } from "react";
import {
  Dumbbell,
  Calendar,
  MessageCircle,
  Users,
  MessageSquare,
  Trash2,
  Eye,
  ThumbsUp,
  Send,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Menu,
  X,
} from "lucide-react";
import MachineRoutineBuilder from "../components/MachineRoutineBuilder";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import StaffChatPanel from "../components/StaffChatPanel";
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

export default function TrainerView({
  user,
  machines = [],
  classes = [],
  routines = [],
  staffUsers = [],
  posts = [],
  messages = [],
  staffChatMessages = [],
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [tab, setTab] = useState("rutinas");
  const [menuMovil, setMenuMovil] = useState(false);

  // Calendario mensual de clases
  const hoy = new Date();
  const [calYear, setCalYear] = useState(hoy.getFullYear());
  const [calMonth, setCalMonth] = useState(hoy.getMonth());
  const [selectedDate, setSelectedDate] = useState(toDateStr(hoy));

  // Muro social 24 hs
  const [postContent, setPostContent] = useState("");
  const [postImage, setPostImage] = useState(null);
  const [posting, setPosting] = useState(false);

  // Respuestas a consultas
  const [replyTexts, setReplyTexts] = useState({});

  const alumnos = staffUsers.filter(
    (u) => u.role === "client" && u.approvalStatus !== "pending",
  );

  const handleSaveRoutine = async (payload) => {
    try {
      await api.post("/routines", payload);
      notificar("¡Rutina guardada con fotos de máquinas!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo guardar la rutina");
    }
  };

  const handleDeleteRoutine = async (id) => {
    if (!window.confirm("¿Eliminar esta rutina?")) return;
    try {
      await api.delete(`/routines/${id}`);
      notificar("Rutina eliminada");
      onRefresh();
    } catch {
      notificar("No se pudo eliminar la rutina");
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
      notificar("Publicado en el muro (visible por 24 hs)");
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

  const handleResponderConsulta = async (msgId) => {
    const texto = replyTexts[msgId];
    if (!texto || !texto.trim()) return;
    try {
      await api.post(`/community/messages/${msgId}/reply`, { body: texto });
      setReplyTexts((prev) => ({ ...prev, [msgId]: "" }));
      notificar("Respuesta enviada");
      onRefresh();
    } catch {
      notificar("Error al responder");
    }
  };

  // Construcción de días del mes seleccionado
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

  const clasesFechaSeleccionada = classes
    .filter((c) => claseAplicaEnFecha(c, selectedDate))
    .sort((a, b) =>
      (a.startTime || "00:00").localeCompare(b.startTime || "00:00"),
    );

  const consultasSocios = messages.filter((m) => m.sender?.role === "client");

  const TABS_PROFE = [
    { id: "rutinas", label: "Rutinas con Fotos", icon: Dumbbell },
    { id: "clases", label: "Calendario de Clases", icon: Calendar },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
    { id: "comunidad", label: "Comunidad (24 hs)", icon: Users },
    {
      id: "consultas",
      label:
        consultasSocios.length > 0
          ? `Consultas (${consultasSocios.length})`
          : "Consultas",
      icon: MessageSquare,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase text-lime-400">
            Panel de Profesor · CG Center Gym
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
            Hola Prof. {user.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setMenuMovil(!menuMovil)}
          className="md:hidden bg-lime-400 text-zinc-950 font-black text-xs px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
        >
          {menuMovil ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>Menú</span>
        </button>
      </div>

      {menuMovil && (
        <div className="md:hidden bg-zinc-900 border border-lime-400/40 rounded-2xl p-2 space-y-1.5">
          {TABS_PROFE.map((t) => {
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

      <div className="hidden md:grid md:grid-cols-5 gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_PROFE.map((t) => {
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
          PESTAÑA 1: RUTINAS CON FOTOS DE MÁQUINAS
         ========================================================= */}
      {tab === "rutinas" && (
        <div className="space-y-6">
          <MachineRoutineBuilder
            machines={machines}
            students={alumnos}
            isClientSelf={false}
            onSaveRoutine={handleSaveRoutine}
            onPreviewImage={onPreviewImage}
          />

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white text-base">
              Rutinas Creadas ({routines.length})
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
                        </div>
                        <div className="font-bold text-white text-sm">
                          {rut.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRoutine(rut._id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {(rut.exercises || []).map((ex, idx) => (
                        <div
                          key={idx}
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
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 2: CALENDARIO MENSUAL DE CLASES E INSCRIPTOS POR FECHA
         ========================================================= */}
      {tab === "clases" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Calendario Mensual */}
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

          {/* Listado de Clases e Inscriptos de la Fecha Elegida */}
          <div className="lg:col-span-6 bg-zinc-900/85 border border-zinc-800 rounded-3xl p-5 space-y-4">
            <div>
              <div className="text-xs font-bold uppercase text-lime-400">
                Fecha Seleccionada:{" "}
                {selectedDate.split("-").reverse().join("/")}
              </div>
              <h3 className="font-black text-white text-base mt-0.5">
                Clases e Inscriptos del Día
              </h3>
            </div>

            {clasesFechaSeleccionada.length === 0 ? (
              <div className="text-xs text-zinc-500 py-8 text-center">
                No hay clases grupales programadas para esta fecha.
              </div>
            ) : (
              <div className="space-y-3">
                {clasesFechaSeleccionada.map((cls) => {
                  const inscriptosEnFecha = (cls.dateBookings || []).filter(
                    (b) => b.date === selectedDate,
                  );
                  return (
                    <div
                      key={cls._id}
                      className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-black text-lime-400">
                            {cls.startTime} hs ·{" "}
                            {cls.trainer?.name || "Staff CG"}
                          </div>
                          <div className="font-bold text-white text-sm">
                            {cls.title}
                          </div>
                        </div>
                        <span className="text-xs font-bold bg-zinc-900 border border-zinc-700 px-3 py-1 rounded-xl text-zinc-200">
                          {inscriptosEnFecha.length} / {cls.maxCapacity}{" "}
                          inscriptos
                        </span>
                      </div>

                      {inscriptosEnFecha.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-zinc-900">
                          {inscriptosEnFecha.map((b, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 bg-lime-400/10 border border-lime-400/30 text-lime-300 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {b.user?.name || "Socio"}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-zinc-500">
                          Aún no hay socios anotados para esta fecha.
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
          PESTAÑA 3: CHAT CG CENTER (1 A 1 PRIVADO)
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
          PESTAÑA 4: COMUNIDAD (24 HS)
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
              placeholder="Compartí un tip de entrenamiento o foto de la clase (dura 24 hs)..."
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
                {posting ? "Publicando..." : "Publicar"}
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
          PESTAÑA 5: CONSULTAS DE SOCIOS
         ========================================================= */}
      {tab === "consultas" && (
        <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-bold text-white text-base">
            Consultas de Socios (24 hs)
          </h3>
          {consultasSocios.length === 0 ? (
            <div className="text-xs text-zinc-500">
              No hay consultas activas.
            </div>
          ) : (
            consultasSocios.map((m) => (
              <div
                key={m._id}
                className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2"
              >
                <div className="font-bold text-xs text-lime-400">
                  {m.sender?.name}
                </div>
                <p className="text-sm text-zinc-200">{m.body}</p>
                {m.replies?.map((r, i) => (
                  <div
                    key={i}
                    className="pl-3 border-l-2 border-lime-400 text-xs text-zinc-300"
                  >
                    <strong>{r.sender?.name}:</strong> {r.body}
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyTexts[m._id] || ""}
                    onChange={(e) =>
                      setReplyTexts({ ...replyTexts, [m._id]: e.target.value })
                    }
                    placeholder="Responder..."
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleResponderConsulta(m._id)}
                    className="bg-lime-400 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Enviar
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
