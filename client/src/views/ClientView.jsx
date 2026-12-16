import { useState, useEffect } from "react";
import {
  Dumbbell,
  Calendar,
  Users,
  Trophy,
  MessageSquare,
  Star,
  Award,
  Send,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Menu,
  X,
  Pencil,
  Trash2,
  UserCircle,
  UserCheck,
  Camera,
  KeyRound,
  Save,
} from "lucide-react";
import MachineRoutineBuilder from "../components/MachineRoutineBuilder";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import ConfirmModal from "../components/ConfirmModal";
import InstallAppButton from "../components/InstallAppButton";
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
  siteConfig,
  machines = [],
  classes = [],
  routines = [],
  trainers = [],
  ranking = [],
  posts = [],
  messages = [],
  challengesData = {},
  onRefresh,
  onPreviewImage,
  onOpenChangePassword,
  onChangeAvatar,
  logoUrl,
  notificar,
}) {
  const [tab, setTab] = useState("rutinas");
  const [menuMovil, setMenuMovil] = useState(false);
  const [mostrarConstructor, setMostrarConstructor] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  // Modal Solicitar Rutina a un Profe
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestForm, setRequestForm] = useState({
    trainerId: "",
    goal: "",
    schedule: "",
  });
  const [sendingRequest, setSendingRequest] = useState(false);

  // Edición de rutina existente
  const [editingRoutine, setEditingRoutine] = useState(null);

  // Mi Perfil (Celular y Mail)
  const [profileForm, setProfileForm] = useState({
    phone: user?.phone || "",
    email: user?.email || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setProfileForm({
      phone: user?.phone || "",
      email: user?.email || "",
    });
  }, [user?.phone, user?.email]);

  // Calendario mensual de inscripción por fecha exacta
  const hoy = new Date();
  const [calYear, setCalYear] = useState(hoy.getFullYear());
  const [calMonth, setCalMonth] = useState(hoy.getMonth());
  const [selectedDate, setSelectedDate] = useState(toDateStr(hoy));

  // Ranking período
  const [rankingPeriod, setRankingPeriod] = useState(
    siteConfig?.annualRankingStarted ? "annual" : "monthly",
  );

  useEffect(() => {
    if (siteConfig?.annualRankingStarted) {
      setRankingPeriod("annual");
    }
  }, [siteConfig?.annualRankingStarted]);

  // Consultas a Recepción y Buzón
  const [consultaTexto, setConsultaTexto] = useState("");
  const [fbCategory, setFbCategory] = useState("sugerencia");
  const [fbMessage, setFbMessage] = useState("");
  const [fbAnonymous, setFbAnonymous] = useState(false);

  // Valores dinámicos configurados por Administración
  const pointsOnTimeRenewal = siteConfig?.pointsConfig?.onTimeRenewal ?? 100;
  const pointsGoogleReview = siteConfig?.pointsConfig?.googleReview ?? 50;
  const pointsIgStory = siteConfig?.pointsConfig?.igStory ?? 10;
  const pointsClassBooking = siteConfig?.pointsConfig?.classBooking ?? 15;
  const pointsCommunityPost = siteConfig?.pointsConfig?.communityPost ?? 20;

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

  const handleRequestRoutine = async (e) => {
    e.preventDefault();
    if (!requestForm.trainerId) {
      notificar("Elegí un profesor de la lista");
      return;
    }
    setSendingRequest(true);
    try {
      await api.post("/routines/request", requestForm);
      setShowRequestModal(false);
      setRequestForm({ trainerId: "", goal: "", schedule: "" });
      notificar("¡Pedido enviado al profesor! Te llegará en Mis Rutinas.");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo enviar la solicitud al profe",
      );
    } finally {
      setSendingRequest(false);
    }
  };

  const abrirEditarRutina = (rut) => {
    setEditingRoutine({
      _id: rut._id,
      title: rut.title || "",
      exercises: (rut.exercises || []).map((ex) => ({
        name: ex.name || "",
        sets: ex.sets ?? 3,
        reps: ex.reps ?? "12",
        weight: ex.weight || "",
        machineImage: ex.machineImage || null,
      })),
    });
  };

  const handleUpdateExerciseField = (idx, field, value) => {
    setEditingRoutine((prev) => {
      const copia = [...prev.exercises];
      copia[idx] = { ...copia[idx], [field]: value };
      return { ...prev, exercises: copia };
    });
  };

  const handleRemoveExerciseFromEdit = (idx) => {
    setEditingRoutine((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((_, i) => i !== idx),
    }));
  };

  const handleGuardarEdicionRutina = async (e) => {
    e.preventDefault();
    if (!editingRoutine) return;
    try {
      await api.put(`/routines/${editingRoutine._id}`, {
        title: editingRoutine.title,
        exercises: editingRoutine.exercises,
      });
      setEditingRoutine(null);
      notificar("¡Rutina actualizada!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo actualizar la rutina");
    }
  };

  const handleEliminarRutina = (rut) => {
    setConfirmState({
      title: "Eliminar rutina",
      message: `¿Querés eliminar "${rut.title}" de tus rutinas activas?`,
      confirmText: "Eliminar",
      variant: "danger",
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await api.delete(`/routines/${rut._id}`);
          notificar("Rutina eliminada");
          onRefresh();
        } catch {
          notificar("No se pudo eliminar la rutina");
        }
      },
    });
  };

  const handleGuardarPerfil = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.put(`/ops/clients/${user._id}`, {
        name: user.name,
        dni: user.dni,
        phone: profileForm.phone.trim(),
        email: profileForm.email.trim(),
      });
      notificar("¡Tus datos de contacto quedaron guardados!");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudieron guardar tus datos",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleReservaFecha = async (classId) => {
    try {
      const { data } = await api.post(`/classes/${classId}/toggle-book`, {
        dateStr: selectedDate,
      });
      notificar(
        data.action === "booked"
          ? `¡Lugar reservado para esa fecha! (+${pointsClassBooking} pts)`
          : "Reserva cancelada",
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo procesar la reserva");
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
    { id: "perfil", label: "Mi Perfil", icon: UserCircle },
  ];

  const obtenerEtiquetaCreador = (rut) => {
    const creadorId = rut.createdBy?._id || rut.createdBy;
    const creadorNombre = rut.createdBy?.name;
    if (!creadorId || String(creadorId) === String(user._id)) {
      return "Armada por vos";
    }
    if (creadorNombre) {
      return `Armada por: Prof. ${creadorNombre}`;
    }
    return "Armada por el Staff CG";
  };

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

      {/* MODAL SOLICITAR RUTINA A UN PROFE */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRequestRoutine}
            className="bg-zinc-900 border border-lime-400/50 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-lime-400 font-black text-sm">
                <UserCheck className="w-4 h-4" />
                <span>Pedir Rutina a un Profe</span>
              </div>
              <button
                type="button"
                onClick={() => setShowRequestModal(false)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-300">
              Elegí con qué profesor querés entrenar y contale tu objetivo o en
              qué horario venís al gimnasio.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Profesor elegido *
                </label>
                <select
                  required
                  value={requestForm.trainerId}
                  onChange={(e) =>
                    setRequestForm({
                      ...requestForm,
                      trainerId: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3 py-2.5 text-white outline-none"
                >
                  <option value="">Seleccionar profesor...</option>
                  {trainers.map((tr) => (
                    <option key={tr._id} value={tr._id}>
                      Prof. {tr.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Objetivo (ej: Tonificar, Hipertrofia, Bajar de peso, Fuerza)
                </label>
                <input
                  type="text"
                  required
                  value={requestForm.goal}
                  onChange={(e) =>
                    setRequestForm({ ...requestForm, goal: e.target.value })
                  }
                  placeholder="Ej: Ganar masa muscular · 4 días por semana"
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3 py-2.5 text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Horario habitual o aclaración (opcional)
                </label>
                <input
                  type="text"
                  value={requestForm.schedule}
                  onChange={(e) =>
                    setRequestForm({
                      ...requestForm,
                      schedule: e.target.value,
                    })
                  }
                  placeholder="Ej: Vengo a la tarde tipo 19 hs"
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3 py-2.5 text-white outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRequestModal(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={sendingRequest}
                className="px-4 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-black cursor-pointer"
              >
                {sendingRequest ? "Enviando..." : "Enviar Pedido al Profe"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL EDITAR RUTINA DEL SOCIO */}
      {editingRoutine && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleGuardarEdicionRutina}
            className="bg-zinc-900 border border-sky-400/50 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <div className="font-black text-sky-400 text-sm flex items-center gap-2">
                <Pencil className="w-4 h-4" />
                <span>Editar Rutina</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Nombre de la rutina
                </label>
                <input
                  type="text"
                  required
                  value={editingRoutine.title}
                  onChange={(e) =>
                    setEditingRoutine({
                      ...editingRoutine,
                      title: e.target.value,
                    })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-bold outline-none"
                />
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {editingRoutine.exercises.map((ex, idx) => (
                  <div
                    key={idx}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) =>
                          handleUpdateExerciseField(idx, "name", e.target.value)
                        }
                        className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-white font-bold outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveExerciseFromEdit(idx)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                        title="Quitar ejercicio"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Series
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={ex.sets}
                          onChange={(e) =>
                            handleUpdateExerciseField(
                              idx,
                              "sets",
                              Number(e.target.value),
                            )
                          }
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-white outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Repeticiones
                        </label>
                        <input
                          type="text"
                          value={ex.reps}
                          onChange={(e) =>
                            handleUpdateExerciseField(
                              idx,
                              "reps",
                              e.target.value,
                            )
                          }
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-white outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-0.5">
                          Peso / Carga
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: 20 kg"
                          value={ex.weight}
                          onChange={(e) =>
                            handleUpdateExerciseField(
                              idx,
                              "weight",
                              e.target.value,
                            )
                          }
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-white outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-black cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Encabezado limpio y motivador del Socio (sin textos de cuotas ni vencimientos) */}
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase text-lime-400">
              Tu Espacio de Entrenamiento · CG Center Gym
            </div>
            <h2 className="text-xl font-black text-white mt-0.5">
              ¡Hola {user.name}!
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {user.assignedTrainer?.name
                ? `Profesor de referencia: Prof. ${user.assignedTrainer.name}`
                : "Entrená, sumá puntos y canjeá premios en el club."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-zinc-950 border border-sky-400/40 rounded-2xl px-3.5 py-2 text-center">
              <div className="text-[10px] uppercase font-bold text-zinc-400">
                Tabla Anual
              </div>
              <div className="text-xl font-black text-sky-400">
                {user.points?.annual ?? 0}
              </div>
            </div>

            <div className="bg-zinc-950 border border-lime-400/40 rounded-2xl px-3.5 py-2 text-center">
              <div className="text-[10px] uppercase font-bold text-zinc-400">
                Canjeables
              </div>
              <div className="text-xl font-black text-lime-400">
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

        {/* Aviso amigable si todavía no completó celular o correo */}
        {(!user.phone || !user.email) && (
          <div className="bg-sky-500/10 border border-sky-400/30 rounded-2xl p-3 text-xs text-sky-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              Completá tu celular y correo en <strong>Mi Perfil</strong> para
              recuperar tu cuenta y recibir avisos si ganás un premio.
            </span>
            <button
              type="button"
              onClick={() => setTab("perfil")}
              className="bg-sky-400 text-zinc-950 font-black text-[11px] px-3 py-1.5 rounded-xl cursor-pointer"
            >
              Completar ahora
            </button>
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
          <div className="pt-1 border-t border-zinc-800 flex justify-center">
            <InstallAppButton logoUrl={logoUrl} />
          </div>
        </div>
      )}

      {/* Pestañas escritorio */}
      <div className="hidden md:grid md:grid-cols-6 gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_SOCIO.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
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
          PESTAÑA 1: MIS RUTINAS CON FOTO DE CADA MÁQUINA
         ========================================================= */}
      {tab === "rutinas" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-white text-base">
              Tus Rutinas Activas ({routines.length})
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRequestModal(true)}
                className="bg-sky-400 hover:bg-sky-300 text-zinc-950 font-black text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>Pedir Rutina a un Profe</span>
              </button>

              <button
                type="button"
                onClick={() => setMostrarConstructor(!mostrarConstructor)}
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {mostrarConstructor ? "Cerrar Constructor" : "Armar Mi Rutina"}
              </button>
            </div>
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
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-6 text-center space-y-3">
              <p className="text-xs text-zinc-400">
                Todavía no tenés rutinas asignadas. Podés pedirle una a tu
                profesor favorito o armar la tuya ahora mismo.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(true)}
                  className="bg-sky-400 hover:bg-sky-300 text-zinc-950 font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" /> Pedir Rutina a un Profe
                </button>
                <button
                  type="button"
                  onClick={() => setMostrarConstructor(true)}
                  className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Armar Mi Rutina
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {routines.map((rut) => (
                <div
                  key={rut._id}
                  className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 mb-1">
                        {obtenerEtiquetaCreador(rut)}
                      </div>
                      <div className="font-black text-white text-base">
                        {rut.title}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {rut.exercises?.length || 0} ejercicios · Tocá la foto
                        para ver la máquina en grande
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => abrirEditarRutina(rut)}
                        className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-sky-400 text-sky-400 cursor-pointer"
                        title="Editar rutina"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEliminarRutina(rut)}
                        className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-red-400 text-zinc-400 hover:text-red-400 cursor-pointer"
                        title="Eliminar rutina"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
                Reservá tu lugar (+{pointsClassBooking} pts por clase)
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
                        {yaReserve
                          ? "Cancelar reserva"
                          : `Reservar (+${pointsClassBooking} pts)`}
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
          PESTAÑA 3: COMUNIDAD UNIFICADA (24 HS)
         ========================================================= */}
      {tab === "comunidad" && (
        <CommunityFeedPanel
          user={user}
          posts={posts}
          communityAds={siteConfig?.communityAds || []}
          pointsForPost={pointsCommunityPost}
          annualRankingStarted={Boolean(siteConfig?.annualRankingStarted)}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}

      {/* =========================================================
          PESTAÑA 4: RANKING Y DESAFÍOS
         ========================================================= */}
      {tab === "ranking" && (
        <div className="space-y-4">
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white">¿Cómo sumar puntos?</span>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-full text-lime-400 font-bold">
                Cuota al día: +{pointsOnTimeRenewal} pts
              </span>
              <span className="bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-full text-amber-300 font-bold">
                Reseña Google: +{pointsGoogleReview} pts
              </span>
              {pointsCommunityPost > 0 && (
                <span className="bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-full text-sky-300 font-bold">
                  Post Comunidad: +{pointsCommunityPost} pts
                </span>
              )}
              <span className="bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-full text-emerald-300 font-bold">
                Clase reservada: +{pointsClassBooking} pts
              </span>
              <span className="bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-full text-pink-300 font-bold">
                Historia IG: +{pointsIgStory} pts
              </span>
            </div>
          </div>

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

      {/* =========================================================
          PESTAÑA 6: MI PERFIL (CELULAR, MAIL, FOTO Y CLAVE)
         ========================================================= */}
      {tab === "perfil" && (
        <div className="max-w-xl mx-auto bg-zinc-900/85 border border-zinc-800 rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-4">
            <label
              className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-lime-400 cursor-pointer shrink-0 group"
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
                <Camera className="w-4 h-4" />
              </span>
              <input
                type="file"
                accept="image/*,.heic,.heif"
                className="hidden"
                onChange={onChangeAvatar}
              />
            </label>

            <div>
              <h3 className="font-black text-white text-lg">{user.name}</h3>
              <div className="text-xs text-zinc-400">
                DNI: <strong>{user.dni || "S/D"}</strong>
              </div>
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-lime-400 mt-1 cursor-pointer hover:underline">
                <Camera className="w-3.5 h-3.5" /> Cambiar foto de perfil
                <input
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="hidden"
                  onChange={onChangeAvatar}
                />
              </label>
            </div>
          </div>

          <div className="bg-sky-500/10 border border-sky-400/30 rounded-2xl p-3.5 text-xs text-sky-200 leading-relaxed">
            Completá tu celular y correo para poder recuperar tu cuenta y
            recibir avisos si ganás un premio.
          </div>

          <form onSubmit={handleGuardarPerfil} className="space-y-3 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1">
                Celular / WhatsApp
              </label>
              <input
                type="text"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, phone: e.target.value })
                }
                placeholder="Ej: 3815123456"
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                value={profileForm.email}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, email: e.target.value })
                }
                placeholder="tuemail@ejemplo.com"
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-white outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={onOpenChangePassword}
                className="bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-amber-300 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Cambiar Contraseña
              </button>

              <button
                type="submit"
                disabled={savingProfile}
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingProfile ? "Guardando..." : "Guardar Datos"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
