import { useState, useMemo } from "react";
import {
  Dumbbell,
  Calendar,
  MessageCircle,
  Users,
  MessageSquare,
  Trash2,
  Eye,
  KeyRound,
  Send,
  Pencil,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Menu,
  X,
  ClipboardList,
} from "lucide-react";
import MachineRoutineBuilder from "../components/MachineRoutineBuilder";
import RoutineEditorModal from "../components/RoutineEditorModal";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import ChangePasswordCard from "../components/ChangePasswordCard";
import StaffChatPanel from "../components/StaffChatPanel";
import ConfirmModal from "../components/ConfirmModal";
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

const puedeGestionarRutinas = (user) => {
  if (!user) return false;
  if (["admin", "superadmin"].includes(user.role)) return true;
  return Boolean(user.permissions?.canCreateRoutines);
};

const ordenarPorNombre = (lista = []) =>
  [...lista].sort((a, b) =>
    String(a.name || "").localeCompare(String(b.name || ""), "es", {
      sensitivity: "base",
    }),
  );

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

const nombreProfe = (name = "") =>
  `Prof. ${String(name)
    .replace(/^((prof\.?|profe)\s+)+/i, "")
    .trim()}`;

export default function TrainerView({
  user,
  siteConfig,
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
  const puedeGestionar = puedeGestionarRutinas(user);
  const [tab, setTab] = useState("rutinas");
  const [menuMovil, setMenuMovil] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [editingRoutine, setEditingRoutine] = useState(null);

  // Calendario mensual de clases
  const hoy = new Date();
  const [calYear, setCalYear] = useState(hoy.getFullYear());
  const [calMonth, setCalMonth] = useState(hoy.getMonth());
  const [selectedDate, setSelectedDate] = useState(toDateStr(hoy));

  // Respuestas a consultas
  const [replyTexts, setReplyTexts] = useState({});

  const alumnos = useMemo(
    () =>
      ordenarPorNombre(
        staffUsers.filter(
          (u) => u.role === "client" && u.approvalStatus !== "pending",
        ),
      ),
    [staffUsers],
  );

  // Solicitudes de rutinas enviadas a este profesor (o al staff en general)
  const solicitudesRutina = messages.filter(
    (m) =>
      m.sender?.role === "client" &&
      (m.body?.includes("Solicitud de rutina") ||
        (m.recipient &&
          String(m.recipient._id || m.recipient) === String(user._id))),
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

  const handleResponderConsulta = async (msgId) => {
    const texto = replyTexts[msgId];
    if (!texto || !texto.trim()) return;
    try {
      await api.post(`/community/messages/${msgId}/reply`, { body: texto });
      setReplyTexts((prev) => ({ ...prev, [msgId]: "" }));
      notificar("Respuesta enviada al socio");
      onRefresh();
    } catch {
      notificar("Error al responder");
    }
  };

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
    {
      id: "rutinas",
      label:
        solicitudesRutina.length > 0
          ? `Rutinas (${solicitudesRutina.length} ped.)`
          : "Rutinas con Fotos",
      icon: Dumbbell,
    },
    { id: "clases", label: "Calendario de Clases", icon: Calendar },
    { id: "clave", label: "Mi Clave", icon: KeyRound },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
    { id: "comunidad", label: "Comunidad (24 hs)", icon: Users },
    {
      id: "consultas",
      label:
        consultasSocios.length > 0
          ? `Pedidos & Consultas (${consultasSocios.length})`
          : "Consultas",
      icon: MessageSquare,
    },
  ];

  return (
    <div className="space-y-5">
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

      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase text-lime-400">
            Panel de Profesor · CG Center Gym
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
            Hola {nombreProfe(user.name)}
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

      <div className="hidden md:grid md:grid-cols-6 gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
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
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =========================================================
          PESTAÑA 1: SOLICITUDES RECIBIDAS + RUTINAS CON FOTOS
         ========================================================= */}
      {tab === "rutinas" && (
        <div className="space-y-6">
          {/* Pedidos de rutina enviados por socios a este profesor */}
          {solicitudesRutina.length > 0 && (
            <div className="bg-sky-500/10 border border-sky-400/40 rounded-2xl p-4 space-y-3">
              <div className="text-xs font-black uppercase text-sky-300 flex items-center gap-1.5">
                <ClipboardList className="w-4 h-4" /> Pedidos de Rutina de
                Socios ({solicitudesRutina.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {solicitudesRutina.map((sol) => (
                  <div
                    key={sol._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-white">
                        {sol.sender?.name || "Socio"}
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        {new Date(sol.createdAt).toLocaleDateString("es-AR")}
                      </span>
                    </div>
                    <p className="text-zinc-300">{sol.body}</p>
                    {sol.replies?.length > 0 && (
                      <div className="text-[11px] text-emerald-400 font-bold">
                        ✓ Respondido: {sol.replies[sol.replies.length - 1].body}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {puedeGestionar ? (
            <MachineRoutineBuilder
              machines={machines}
              students={alumnos}
              isClientSelf={false}
              onSaveRoutine={handleSaveRoutine}
              onPreviewImage={onPreviewImage}
            />
          ) : (
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-400">
              No tenés permiso habilitado para armar o editar rutinas.
              Solicitalo a Administración.
            </div>
          )}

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
                          {rut.trainer?.name
                            ? ` · Armada por: ${nombreProfe(rut.trainer.name)}`
                            : ""}
                        </div>
                        <div className="font-bold text-white text-sm">
                          {rut.title}
                        </div>
                      </div>
                      {puedeGestionar && (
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
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {(rut.exercises || []).map((ex, idx) => (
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
                          {inscriptosEnFecha.length} /{" "}
                          {cls.maxCapacity ?? cls.capacity ?? 15} inscriptos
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
          PESTAÑA 4: COMUNIDAD UNIFICADA (24 HS)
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
          PESTAÑA 5: CONSULTAS Y PEDIDOS DE SOCIOS
         ========================================================= */}
      {tab === "consultas" && (
        <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-bold text-white text-base">
            Pedidos de Rutina y Consultas de Socios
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
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-lime-400">
                    {m.sender?.name}
                  </span>
                  <span className="text-zinc-500 text-[11px]">
                    {new Date(m.createdAt).toLocaleString("es-AR")}
                  </span>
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
                    placeholder="Responder al socio..."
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

      {tab === "clave" && <ChangePasswordCard notificar={notificar} />}
    </div>
  );
}
