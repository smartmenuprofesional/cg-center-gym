import { useState, useEffect, useMemo } from "react";
import {
  Dumbbell,
  Calendar,
  Trophy,
  ThumbsUp,
  MessageSquare,
  CheckCircle2,
  Circle,
  UserCheck,
  User,
  KeyRound,
  Camera,
  Save,
  Menu,
  X,
  ShoppingBag,
  Send,
  Pencil,
  Trash2,
  Plus,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import InstallAppButton from "../components/InstallAppButton";
import ConfirmModal from "../components/ConfirmModal";
import MachineRoutineBuilder from "../components/MachineRoutineBuilder";
import api from "../services/api";

const CATEGORIA_LABEL = {
  suplementos: "Suplementos",
  bebidas: "Bebidas / Cantina",
  indumentaria: "Indumentaria",
  servicios: "Servicios",
  otro: "Accesorios / Otros",
};

const MESES_ES = [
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

const DIAS_CAL_HEADER = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const MAP_JS_DAY_TO_NAME = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const normalizarTexto = (txt = "") =>
  String(txt)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const aMinutos = (hora = "00:00") => {
  const [h, m] = String(hora).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const formatearFechaLocal = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const parseFechaLocal = (ymd) => {
  const [y, m, d] = String(ymd).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export default function ClientView({
  user,
  siteConfig,
  machines = [],
  classes = [],
  routines = [],
  trainers = [],
  products = [],
  ranking = [],
  posts = [],
  messages,
  challengesData = {},
  onRefresh,
  onPreviewImage,
  onOpenChangePassword,
  onChangeAvatar,
  notificar,
}) {
  const [tab, setTab] = useState("rutinas");
  const [menuMovil, setMenuMovil] = useState(false);

  // Lista de profesores
  const listaProfes = useMemo(() => {
    const map = new Map();
    trainers.forEach((t) => {
      if (t?._id) map.set(String(t._id), t);
    });
    classes.forEach((c) => {
      if (c.trainer?._id) map.set(String(c.trainer._id), c.trainer);
    });
    if (user.assignedTrainer?._id) {
      map.set(String(user.assignedTrainer._id), user.assignedTrainer);
    }
    return Array.from(map.values());
  }, [trainers, classes, user.assignedTrainer]);

  const [selectedTrainerId, setSelectedTrainerId] = useState(
    user.assignedTrainer?._id || user.assignedTrainer || "",
  );
  const [routineGoal, setRoutineGoal] = useState("");
  const [routineSchedule, setRoutineSchedule] = useState("");
  const [showSelfBuilder, setShowSelfBuilder] = useState(false);

  // Edición de rutina propia
  const [editingRoutineId, setEditingRoutineId] = useState("");
  const [editRoutineTitle, setEditRoutineTitle] = useState("");
  const [editRoutineExercises, setEditRoutineExercises] = useState([]);
  const [confirmDeleteRoutine, setConfirmDeleteRoutine] = useState(null);

  // Calendario Mensual de Clases y Reservas
  const hoyDate = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);
  const hoy = useMemo(() => formatearFechaLocal(hoyDate), [hoyDate]);

  const [calMonth, setCalMonth] = useState(
    () => new Date(hoyDate.getFullYear(), hoyDate.getMonth(), 1),
  );
  const [selectedDateStr, setSelectedDateStr] = useState(hoy);
  const [confirmCancel, setConfirmCancel] = useState(null);

  // Perfil del socio y contraseña
  const [profileForm, setProfileForm] = useState({
    name: user.name || "",
    phone: user.phone || "",
    email: user.email || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [passForm, setPassForm] = useState({
    currentPassword: "",
    newPassword: "",
  });
  const [savingPass, setSavingPass] = useState(false);

  // Consultas a Recepción / Profesores
  const [localMessages, setLocalMessages] = useState([]);
  const [msgTargetRole, setMsgTargetRole] = useState("employee");
  const [coachMsg, setCoachMsg] = useState("");

  // Buzón de Quejas y Sugerencias
  const [fbCategory, setFbCategory] = useState("sugerencia");
  const [fbText, setFbText] = useState("");
  const [fbAnon, setFbAnon] = useState(false);

  useEffect(() => {
    if (!selectedTrainerId && listaProfes[0]?._id) {
      setSelectedTrainerId(listaProfes[0]._id);
    }
  }, [listaProfes, selectedTrainerId]);

  useEffect(() => {
    if (Array.isArray(messages)) {
      setLocalMessages(messages);
      return;
    }
    let activo = true;
    api
      .get("/community/messages")
      .then((res) => {
        if (activo) setLocalMessages(res.data?.messages || []);
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [messages]);

  const rankingIniciado = Boolean(siteConfig?.annualRankingStarted);
  const pointsClassBooking = siteConfig?.pointsConfig?.classBooking ?? 15;
  const pointsCommunityPost = siteConfig?.pointsConfig?.communityPost ?? 20;

  const premiosCanjeables = products.filter(
    (p) => p.isRedeemable && (p.redeemCostPoints || 0) > 0,
  );
  const productosCatalogo = products.filter(
    (p) => p.itemType !== "service" && p.category !== "servicios",
  );
  const serviciosCatalogo = products.filter(
    (p) => p.itemType === "service" || p.category === "servicios",
  );

  // --- Lógica del Calendario Mensual ---
  const obtenerClasesDeFecha = (ymd) => {
    const fechaObj = parseFechaLocal(ymd);
    const nombreDia = MAP_JS_DAY_TO_NAME[fechaObj.getDay()];
    return classes
      .filter((c) => {
        if (c.isActive === false) return false;
        if (normalizarTexto(c.dayOfWeek) !== normalizarTexto(nombreDia)) {
          return false;
        }
        if (c.startDate && ymd < c.startDate) return false;
        if (c.endDate && ymd > c.endDate) return false;
        if (c.recurrenceType === "once" && c.startDate && c.startDate !== ymd) {
          return false;
        }
        return true;
      })
      .sort((a, b) => aMinutos(a.startTime) - aMinutos(b.startTime));
  };

  const celdasCalendario = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const primerDiaMes = new Date(year, month, 1);
    const diasEnMes = new Date(year, month + 1, 0).getDate();
    // Lunes = 0 ... Domingo = 6
    const offsetLunes = (primerDiaMes.getDay() + 6) % 7;

    const celdas = [];
    for (let i = 0; i < offsetLunes; i++) {
      celdas.push(null);
    }
    for (let day = 1; day <= diasEnMes; day++) {
      const dObj = new Date(year, month, day);
      const ymd = formatearFechaLocal(dObj);
      celdas.push({
        day,
        ymd,
        isPast: ymd < hoy,
        isToday: ymd === hoy,
        isSunday: dObj.getDay() === 0,
      });
    }
    return celdas;
  }, [calMonth, hoy]);

  // Fechas futuras donde el socio ya tiene reserva confirmada
  const misProximasReservas = useMemo(() => {
    const lista = [];
    classes.forEach((cls) => {
      (cls.dateBookings || []).forEach((b) => {
        const uid = String(b.user?._id || b.user);
        if (uid === String(user._id) && b.date >= hoy) {
          lista.push({
            clsId: cls._id,
            title: cls.title,
            startTime: cls.startTime,
            dayOfWeek: cls.dayOfWeek,
            date: b.date,
          });
        }
      });
    });
    return lista.sort((a, b) =>
      a.date === b.date
        ? aMinutos(a.startTime) - aMinutos(b.startTime)
        : a.date.localeCompare(b.date),
    );
  }, [classes, user._id, hoy]);

  const clasesDiaSeleccionado = useMemo(
    () => obtenerClasesDeFecha(selectedDateStr),
    [classes, selectedDateStr],
  );

  const fechaSeleccionadaObj = useMemo(
    () => parseFechaLocal(selectedDateStr),
    [selectedDateStr],
  );

  // --- Handlers de Rutinas ---
  const handlePedirRutinaProfe = async (e) => {
    e.preventDefault();
    const profId =
      selectedTrainerId ||
      user.assignedTrainer?._id ||
      user.assignedTrainer ||
      listaProfes[0]?._id;
    if (!profId) {
      notificar("Seleccioná un profesor disponible");
      return;
    }
    try {
      await api.post("/routines/request", {
        trainerId: profId,
        goal: routineGoal,
        scheduleNote: routineSchedule,
      });
      setRoutineGoal("");
      setRoutineSchedule("");
      notificar("¡Solicitud enviada al profesor! Pronto cargará tu rutina.");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo enviar la solicitud al profe",
      );
    }
  };

  const handleGuardarRutinaPropia = async (payload) => {
    try {
      await api.post("/routines", payload);
      setShowSelfBuilder(false);
      notificar("¡Tu rutina fue guardada!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo guardar la rutina");
    }
  };

  const toggleEjercicio = async (routineId, exerciseId) => {
    try {
      await api.put(`/routines/${routineId}/exercises/${exerciseId}/toggle`);
      onRefresh();
    } catch {
      notificar("Error al actualizar ejercicio");
    }
  };

  const iniciarEdicionRutina = (rutina) => {
    setEditingRoutineId(rutina._id);
    setEditRoutineTitle(rutina.title || "");
    setEditRoutineExercises(
      (rutina.exercises || []).map((ex) => ({
        name: ex.name || "",
        sets: ex.sets ?? 3,
        reps: ex.reps || "12",
        weight: ex.weight || "",
        machineImage: ex.machineImage || { url: "", public_id: "" },
        completed: Boolean(ex.completed),
      })),
    );
  };

  const handleGuardarEdicionRutina = async (routineId) => {
    if (!editRoutineTitle.trim() || editRoutineExercises.length === 0) {
      notificar("La rutina debe tener título y al menos un ejercicio");
      return;
    }
    try {
      await api.put(`/routines/${routineId}`, {
        title: editRoutineTitle.trim(),
        exercises: editRoutineExercises,
      });
      setEditingRoutineId("");
      notificar("Rutina actualizada");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al editar rutina");
    }
  };

  const confirmarEliminarRutina = async () => {
    if (!confirmDeleteRoutine) return;
    const id = confirmDeleteRoutine;
    setConfirmDeleteRoutine(null);
    try {
      await api.delete(`/routines/${id}`);
      notificar("Rutina eliminada");
      onRefresh();
    } catch {
      notificar("No se pudo eliminar la rutina");
    }
  };

  // --- Handlers de Clases ---
  const handleReservar = async (cls, fechaTarget) => {
    const fecha = fechaTarget || selectedDateStr || hoy;
    try {
      const { data } = await api.post(`/classes/${cls._id}/book`, {
        date: fecha,
      });
      notificar(data.mensaje || "¡Lugar reservado con éxito!");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo reservar");
    }
  };

  const handleCancelarReserva = (clsId, dateStr) => {
    setConfirmCancel({
      clsId,
      dateStr,
      message: `¿Querés cancelar tu reserva del ${dateStr.split("-").reverse().join("/")}?`,
    });
  };

  const confirmarCancelacion = async () => {
    if (!confirmCancel) return;
    const { clsId, dateStr } = confirmCancel;
    setConfirmCancel(null);
    try {
      await api.post(`/classes/${clsId}/cancel`, { date: dateStr });
      notificar("Reserva cancelada");
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "Error al cancelar");
    }
  };

  // --- Handlers de Consultas y Buzón ---
  const handleEnviarConsulta = async (e) => {
    e.preventDefault();
    if (!coachMsg.trim()) return;
    try {
      await api.post("/community/messages", {
        targetRole: msgTargetRole,
        body: coachMsg.trim(),
      });
      setCoachMsg("");
      notificar(
        msgTargetRole === "employee"
          ? "Consulta enviada a Recepción"
          : "Consulta enviada a los Profesores",
      );
      const res = await api.get("/community/messages");
      setLocalMessages(res.data?.messages || []);
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo enviar la consulta");
    }
  };

  const handleEnviarBuzon = async (e) => {
    e.preventDefault();
    if (!fbText.trim()) return;
    try {
      await api.post("/ops/feedback", {
        category: fbCategory,
        message: fbText.trim(),
        isAnonymous: fbAnon,
      });
      setFbText("");
      notificar("¡Gracias! Tu mensaje llegó a Administración.");
    } catch {
      notificar("Error al enviar al buzón");
    }
  };

  // --- Handlers de Perfil, Avatar y Contraseña ---
  const handleGuardarPerfil = async (e) => {
    e.preventDefault();
    if (profileForm.name.trim().length < 3) {
      notificar("Ingresá tu nombre y apellido completo");
      return;
    }
    setSavingProfile(true);
    try {
      await api.put(`/ops/clients/${user._id}`, {
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        email: profileForm.email.trim(),
      });
      notificar("¡Tus datos de perfil fueron actualizados!");
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudieron guardar los cambios",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubirFotoPerfil = async (file) => {
    if (!file) return;
    if (onChangeAvatar) {
      onChangeAvatar(file);
      return;
    }
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("imagen", file);
      await api.post(`/ops/clients/${user._id}/avatar`, fd);
      notificar("¡Foto de perfil actualizada!");
      onRefresh();
    } catch {
      notificar("No se pudo subir la foto de perfil");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCambiarClave = async (e) => {
    e.preventDefault();
    if (passForm.newPassword.length < 4) {
      notificar("La nueva clave debe tener al menos 4 caracteres");
      return;
    }
    setSavingPass(true);
    try {
      await api.put("/auth/change-password", passForm);
      setPassForm({ currentPassword: "", newPassword: "" });
      notificar("¡Contraseña actualizada correctamente!");
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo cambiar la contraseña",
      );
    } finally {
      setSavingPass(false);
    }
  };

  const activeChallenges = challengesData?.activeChallenges || [];
  const myWins = challengesData?.myWins || [];
  const puntosCanjeablesSocio =
    user.points?.redeemable ?? user.points?.annual ?? 0;

  const TABS_SOCIO = [
    { id: "rutinas", label: "Mi Rutina", icon: Dumbbell },
    { id: "clases", label: "Clases", icon: Calendar },
    { id: "comunidad", label: "Comunidad", icon: ThumbsUp },
    { id: "ranking", label: "Ranking y Premios", icon: Trophy },
    { id: "tienda", label: "Tienda y Canjes", icon: ShoppingBag },
    { id: "consultas", label: "Consultas y Buzón", icon: MessageSquare },
    { id: "perfil", label: "Mi Perfil", icon: User },
  ];

  return (
    <div className="space-y-6">
      <ConfirmModal
        open={Boolean(confirmCancel)}
        title="Cancelar reserva de clase"
        message={confirmCancel?.message}
        confirmText="Sí, cancelar reserva"
        variant="danger"
        onConfirm={confirmarCancelacion}
        onCancel={() => setConfirmCancel(null)}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteRoutine)}
        title="Eliminar rutina"
        message="¿Querés eliminar esta rutina de tu listado?"
        confirmText="Eliminar"
        variant="danger"
        onConfirm={confirmarEliminarRutina}
        onCancel={() => setConfirmDeleteRoutine(null)}
      />

      {/* Cabecera con puntos del socio + Menú móvil */}
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase text-lime-400">
            Panel del Socio · CG Center Gym
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
            Hola, {user.name}
          </h2>
          {user.assignedTrainer?.name && (
            <div className="text-xs text-zinc-400 mt-0.5">
              Profesor asignado:{" "}
              <strong className="text-white">
                {user.assignedTrainer.name}
              </strong>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-2xl text-center">
            <div className="text-[10px] text-zinc-400 uppercase font-bold">
              Tabla Anual
            </div>
            <div className="text-base sm:text-lg font-black text-lime-400">
              {user.points?.annual ?? 0} pts
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-2xl text-center">
            <div className="text-[10px] text-zinc-400 uppercase font-bold">
              Canjeables
            </div>
            <div className="text-base sm:text-lg font-black text-sky-400">
              {puntosCanjeablesSocio} pts
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMenuMovil(!menuMovil)}
            className="lg:hidden bg-lime-400 text-zinc-950 font-black text-xs px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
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

      {/* Menú móvil desplegable */}
      {menuMovil && (
        <div className="lg:hidden bg-zinc-900 border border-lime-400/40 rounded-2xl p-2 space-y-1.5">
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

      {/* Navegación escritorio */}
      <div className="hidden lg:grid lg:grid-cols-7 gap-1.5 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_SOCIO.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                tab === t.id
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =========================================================
          PESTAÑA 1: MI RUTINA (PEDIR A UN PROFE O ARMAR PROPIA)
         ========================================================= */}
      {tab === "rutinas" && (
        <div className="space-y-5">
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-lime-400" /> Pedir Rutina a
                un Profesor
              </h3>
              <button
                type="button"
                onClick={() => setShowSelfBuilder(!showSelfBuilder)}
                className="bg-zinc-950 border border-lime-400/40 text-lime-300 hover:bg-lime-400 hover:text-zinc-950 font-bold text-xs px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showSelfBuilder ? "Cerrar Creador" : "Armar mi Propia Rutina"}
              </button>
            </div>

            <form
              onSubmit={handlePedirRutinaProfe}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs"
            >
              <select
                value={selectedTrainerId}
                onChange={(e) => setSelectedTrainerId(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              >
                <option value="">Elegir profesor...</option>
                {listaProfes.map((pr) => (
                  <option key={pr._id} value={pr._id}>
                    Prof. {pr.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="Objetivo (ej: hipertrofia, bajar peso...)"
                value={routineGoal}
                onChange={(e) => setRoutineGoal(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />

              <input
                type="text"
                placeholder="Horario habitual (ej: 19 hs)"
                value={routineSchedule}
                onChange={(e) => setRoutineSchedule(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />

              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black rounded-xl py-2.5 px-4 cursor-pointer"
              >
                Solicitar Rutina
              </button>
            </form>
          </div>

          {showSelfBuilder && (
            <MachineRoutineBuilder
              machines={machines}
              students={[]}
              isClientSelf={true}
              onSaveRoutine={handleGuardarRutinaPropia}
              onPreviewImage={onPreviewImage}
            />
          )}

          {routines.length === 0 ? (
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-400">
              Todavía no tenés rutinas cargadas. Pedile una a tu profesor o armá
              la tuya con el catálogo de máquinas.
            </div>
          ) : (
            routines.map((rutina) => {
              const editando = editingRoutineId === rutina._id;
              return (
                <div
                  key={rutina._id}
                  className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
                >
                  {editando ? (
                    <div className="space-y-3 text-xs">
                      <input
                        type="text"
                        value={editRoutineTitle}
                        onChange={(e) => setEditRoutineTitle(e.target.value)}
                        className="w-full bg-zinc-950 border border-lime-400/50 rounded-xl px-3 py-2 font-bold text-white outline-none"
                      />
                      <div className="space-y-2">
                        {editRoutineExercises.map((ej, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-zinc-950 border border-zinc-800 rounded-xl p-2.5"
                          >
                            <input
                              type="text"
                              value={ej.name}
                              onChange={(e) => {
                                const copy = [...editRoutineExercises];
                                copy[idx] = {
                                  ...copy[idx],
                                  name: e.target.value,
                                };
                                setEditRoutineExercises(copy);
                              }}
                              placeholder="Ejercicio"
                              className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                            />
                            <input
                              type="number"
                              min="1"
                              value={ej.sets}
                              onChange={(e) => {
                                const copy = [...editRoutineExercises];
                                copy[idx] = {
                                  ...copy[idx],
                                  sets: Number(e.target.value) || 1,
                                };
                                setEditRoutineExercises(copy);
                              }}
                              placeholder="Series"
                              className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                            />
                            <input
                              type="text"
                              value={ej.reps}
                              onChange={(e) => {
                                const copy = [...editRoutineExercises];
                                copy[idx] = {
                                  ...copy[idx],
                                  reps: e.target.value,
                                };
                                setEditRoutineExercises(copy);
                              }}
                              placeholder="Reps"
                              className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                            />
                            <input
                              type="text"
                              value={ej.weight}
                              onChange={(e) => {
                                const copy = [...editRoutineExercises];
                                copy[idx] = {
                                  ...copy[idx],
                                  weight: e.target.value,
                                };
                                setEditRoutineExercises(copy);
                              }}
                              placeholder="Peso / Carga"
                              className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingRoutineId("")}
                          className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGuardarEdicionRutina(rutina._id)}
                          className="px-4 py-1.5 rounded-xl bg-lime-400 text-zinc-950 font-bold cursor-pointer"
                        >
                          Guardar Cambios
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="border-b border-zinc-800 pb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-white text-base sm:text-lg">
                            {rutina.title}
                          </h3>
                          <p className="text-xs text-lime-400 font-semibold">
                            {rutina.trainer?.name
                              ? `Armada por: Prof. ${rutina.trainer.name}`
                              : "Armada por vos"}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => iniciarEdicionRutina(rutina)}
                            className="bg-zinc-950 border border-zinc-800 hover:border-sky-400 text-sky-300 text-xs px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRoutine(rutina._id)}
                            className="bg-zinc-950 border border-zinc-800 hover:border-red-400 text-zinc-400 hover:text-red-400 text-xs px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Eliminar
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {(rutina.exercises || []).map((ej) => (
                          <div
                            key={ej._id}
                            className="bg-zinc-950/85 border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleEjercicio(rutina._id, ej._id)
                                }
                                className="mt-0.5 text-lime-400 cursor-pointer"
                              >
                                {ej.completed ? (
                                  <CheckCircle2 className="w-5 h-5" />
                                ) : (
                                  <Circle className="w-5 h-5 text-zinc-500" />
                                )}
                              </button>
                              <div>
                                <div
                                  className={`font-semibold text-sm ${
                                    ej.completed
                                      ? "line-through text-zinc-500"
                                      : "text-white"
                                  }`}
                                >
                                  {ej.name}
                                </div>
                                <div className="text-xs text-zinc-400 mt-0.5">
                                  {ej.sets} series · {ej.reps} reps
                                  {ej.weight ? ` · ${ej.weight}` : ""}
                                </div>
                              </div>
                            </div>

                            {ej.machineImage?.url && (
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewImage?.(ej.machineImage.url, ej.name)
                                }
                                className="shrink-0 cursor-pointer"
                              >
                                <img
                                  src={ej.machineImage.url}
                                  alt={ej.name}
                                  className="w-14 h-14 rounded-lg object-cover border border-zinc-700 hover:border-lime-400"
                                />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 2: CLASES GRUPALES (CALENDARIO MENSUAL INTERACTIVO)
         ========================================================= */}
      {tab === "clases" && (
        <div className="space-y-5">
          {/* Mis reservas próximas */}
          {misProximasReservas.length > 0 && (
            <div className="bg-zinc-900/85 border border-lime-400/35 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-black uppercase text-lime-400">
                Tus Próximas Clases Reservadas ({misProximasReservas.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {misProximasReservas.map((r, i) => (
                  <div
                    key={`${r.clsId}-${r.date}-${i}`}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs flex items-center gap-2.5"
                  >
                    <div>
                      <span className="font-bold text-white">{r.title}</span>
                      <span className="text-zinc-400 ml-1.5">
                        · {r.dayOfWeek} {r.date.split("-").reverse().join("/")}{" "}
                        ({r.startTime} hs)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCancelarReserva(r.clsId, r.date)}
                      className="text-zinc-500 hover:text-red-400 cursor-pointer"
                      title="Cancelar reserva"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Calendario Mensual */}
            <div className="lg:col-span-7 bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-black text-white text-base">
                    {MESES_ES[calMonth.getMonth()]} {calMonth.getFullYear()}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Tocá cualquier día del mes (esta semana o próximas) para ver
                    y reservar clases.
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCalMonth(
                        new Date(
                          calMonth.getFullYear(),
                          calMonth.getMonth() - 1,
                          1,
                        ),
                      )
                    }
                    className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-lime-400 text-zinc-300 cursor-pointer"
                    title="Mes anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalMonth(
                        new Date(hoyDate.getFullYear(), hoyDate.getMonth(), 1),
                      );
                      setSelectedDateStr(hoy);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-lime-400 text-[11px] font-bold text-lime-400 cursor-pointer"
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCalMonth(
                        new Date(
                          calMonth.getFullYear(),
                          calMonth.getMonth() + 1,
                          1,
                        ),
                      )
                    }
                    className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-lime-400 text-zinc-300 cursor-pointer"
                    title="Mes siguiente"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Cabecera Lun - Dom */}
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {DIAS_CAL_HEADER.map((d) => (
                  <div
                    key={d}
                    className="text-[11px] font-black uppercase text-zinc-500 py-1"
                  >
                    {d}
                  </div>
                ))}
              </div>

              {/* Celdas del mes */}
              <div className="grid grid-cols-7 gap-1.5">
                {celdasCalendario.map((celda, idx) => {
                  if (!celda) {
                    return (
                      <div key={`empty-${idx}`} className="h-12 sm:h-14" />
                    );
                  }

                  const clasesDelDia = obtenerClasesDeFecha(celda.ymd);
                  const tieneClases = clasesDelDia.length > 0;
                  const tengoReservaEseDia = clasesDelDia.some((c) =>
                    (c.dateBookings || []).some(
                      (b) =>
                        b.date === celda.ymd &&
                        String(b.user?._id || b.user) === String(user._id),
                    ),
                  );
                  const seleccionado = selectedDateStr === celda.ymd;

                  return (
                    <button
                      key={celda.ymd}
                      type="button"
                      disabled={celda.isPast}
                      onClick={() => setSelectedDateStr(celda.ymd)}
                      className={`h-12 sm:h-14 rounded-xl border flex flex-col items-center justify-center relative transition ${
                        celda.isPast
                          ? "bg-zinc-950/30 border-zinc-900 text-zinc-600 cursor-not-allowed"
                          : seleccionado
                            ? "bg-lime-400 text-zinc-950 border-lime-300 font-black shadow-md cursor-pointer"
                            : tengoReservaEseDia
                              ? "bg-sky-500/15 border-sky-400/50 text-white font-bold cursor-pointer"
                              : tieneClases
                                ? "bg-zinc-950 border-zinc-800 hover:border-lime-400/60 text-white font-bold cursor-pointer"
                                : "bg-zinc-950/60 border-zinc-900 text-zinc-500 hover:border-zinc-700 cursor-pointer"
                      }`}
                    >
                      <span className="text-xs sm:text-sm">{celda.day}</span>

                      {!celda.isPast && tieneClases && (
                        <div className="flex items-center gap-0.5 mt-1">
                          {clasesDelDia.slice(0, 3).map((_, dotIdx) => (
                            <span
                              key={dotIdx}
                              className={`w-1.5 h-1.5 rounded-full ${
                                seleccionado
                                  ? "bg-zinc-950"
                                  : tengoReservaEseDia
                                    ? "bg-sky-400"
                                    : "bg-lime-400"
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-lime-400" /> Clases
                  disponibles
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-400" /> Ya tenés
                  reserva
                </span>
              </div>
            </div>

            {/* Clases del día seleccionado */}
            <div className="lg:col-span-5 bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="border-b border-zinc-800 pb-3">
                <div className="text-[11px] font-black uppercase text-lime-400">
                  {MAP_JS_DAY_TO_NAME[fechaSeleccionadaObj.getDay()]}
                </div>
                <h4 className="font-black text-white text-base">
                  {fechaSeleccionadaObj.getDate()} de{" "}
                  {MESES_ES[fechaSeleccionadaObj.getMonth()]}{" "}
                  {fechaSeleccionadaObj.getFullYear()}
                </h4>
              </div>

              {clasesDiaSeleccionado.length === 0 ? (
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-6 text-center text-xs text-zinc-400">
                  No hay clases grupales programadas para este día. Elegí otro
                  día marcado con punto verde en el calendario.
                </div>
              ) : (
                <div className="space-y-3">
                  {clasesDiaSeleccionado.map((cls) => {
                    const reservasFecha = (cls.dateBookings || []).filter(
                      (b) => b.date === selectedDateStr,
                    );
                    const yaAnotado = reservasFecha.some(
                      (b) => String(b.user?._id || b.user) === String(user._id),
                    );
                    const cupoActual = reservasFecha.length;
                    const cupoMaximo = cls.capacity || cls.maxCapacity || 15;
                    const sinCupo = cupoActual >= cupoMaximo && !yaAnotado;

                    return (
                      <div
                        key={cls._id}
                        className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="inline-flex items-center gap-1 text-xs font-black text-lime-400">
                              <Clock className="w-3.5 h-3.5" />
                              <span>{cls.startTime} hs</span>
                            </div>
                            <div className="font-bold text-white text-sm mt-0.5">
                              {cls.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">
                              Profe: {cls.trainer?.name || "Equipo CG"} · Cupos:{" "}
                              <strong className="text-white">
                                {cupoActual}/{cupoMaximo}
                              </strong>
                            </div>
                          </div>

                          {cls.price && (
                            <span className="text-[11px] font-bold bg-sky-500/15 text-sky-400 px-2 py-0.5 rounded-lg">
                              {cls.price}
                            </span>
                          )}
                        </div>

                        {yaAnotado ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleCancelarReserva(cls._id, selectedDateStr)
                            }
                            className="w-full bg-zinc-900 hover:bg-red-500/20 text-lime-400 hover:text-red-300 border border-lime-400/40 font-bold text-xs py-2 px-3 rounded-xl cursor-pointer"
                          >
                            Reservado ✓ (Cancelar)
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={sinCupo}
                            onClick={() => handleReservar(cls, selectedDateStr)}
                            className="w-full bg-lime-400 hover:bg-lime-300 disabled:opacity-40 text-zinc-950 font-black text-xs py-2 px-3 rounded-xl cursor-pointer"
                          >
                            {sinCupo
                              ? "Cupo Completo"
                              : rankingIniciado && pointsClassBooking > 0
                                ? `Reservar Lugar (+${pointsClassBooking} pts)`
                                : "Reservar Lugar"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 3: COMUNIDAD CG CENTER GYM (CON ANUNCIOS)
         ========================================================= */}
      {tab === "comunidad" && (
        <CommunityFeedPanel
          user={user}
          posts={posts}
          communityAds={siteConfig?.communityAds || []}
          pointsForPost={pointsCommunityPost}
          annualRankingStarted={rankingIniciado}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
        />
      )}

      {/* =========================================================
          PESTAÑA 4: RANKING ANUAL Y DESAFÍOS
         ========================================================= */}
      {tab === "ranking" && (
        <div className="space-y-4">
          {myWins.map((w) => (
            <div
              key={w._id}
              className="bg-amber-400/15 border border-amber-400/50 rounded-2xl p-4 text-xs text-amber-200"
            >
              🏆 <strong>¡Felicitaciones!</strong> Ganaste el desafío{" "}
              <strong>{w.title}</strong> con{" "}
              <strong>{w.winner?.points} pts</strong>. Premio:{" "}
              <strong>{w.prize}</strong>.
            </div>
          ))}

          {activeChallenges.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {activeChallenges.map((ch) => (
                <div
                  key={ch._id}
                  className="bg-gradient-to-br from-lime-400/15 to-zinc-900 border border-lime-400/40 rounded-2xl p-4"
                >
                  <span className="text-[10px] font-black uppercase bg-lime-400 text-zinc-950 px-2 py-0.5 rounded-full">
                    Desafío{" "}
                    {ch.period === "weekly"
                      ? "Semanal"
                      : ch.period === "monthly"
                        ? "Mensual"
                        : "Anual"}
                  </span>
                  <div className="font-bold text-white text-sm mt-1.5">
                    {ch.title}
                  </div>
                  <div className="text-xs text-lime-400 font-semibold mt-0.5">
                    Premio: {ch.prize}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-1">
                    Cierra: {new Date(ch.endDate).toLocaleDateString("es-AR")}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Trophy className="w-4 h-4 text-lime-400" /> Tabla Anual de Socios
            </h3>
            <div className="space-y-2">
              {ranking.map((s, idx) => {
                const esYo = String(s._id) === String(user._id);
                return (
                  <div
                    key={s._id}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs border ${
                      esYo
                        ? "bg-lime-400/15 border-lime-400/50"
                        : "bg-zinc-950/85 border-zinc-800"
                    }`}
                  >
                    <span className="font-semibold text-white">
                      <strong className="text-lime-400 mr-2">#{idx + 1}</strong>
                      {s.name} {esYo ? "(Vos)" : ""}
                    </span>
                    <span className="text-lime-400 font-black">
                      {s.points?.annual ?? 0} pts
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 5: TIENDA, SERVICIOS Y CANJES POR PUNTOS
         ========================================================= */}
      {tab === "tienda" && (
        <div className="space-y-5">
          <div className="bg-zinc-900/85 border border-sky-400/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <strong className="text-white text-sm">
                Tus puntos disponibles para canje:{" "}
                <span className="text-sky-400">
                  {puntosCanjeablesSocio} pts
                </span>
              </strong>
              <p className="text-zinc-400 mt-0.5">
                Solicitá tus compras o canjes de premios directamente en
                Recepción.
              </p>
            </div>
          </div>

          {premiosCanjeables.length > 0 && (
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm">
                Premios Canjeables por Puntos
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {premiosCanjeables.map((p) => {
                  const alcanza =
                    puntosCanjeablesSocio >= (p.redeemCostPoints || 0);
                  return (
                    <div
                      key={p._id}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-xs space-y-1"
                    >
                      <div className="font-bold text-white">{p.name}</div>
                      <div className="text-amber-300 font-black">
                        Canje: {p.redeemCostPoints} pts
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          alcanza ? "text-emerald-400" : "text-zinc-500"
                        }`}
                      >
                        {alcanza
                          ? "✓ Te alcanzan tus puntos"
                          : `Te faltan ${(p.redeemCostPoints || 0) - puntosCanjeablesSocio} pts`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {productosCatalogo.length > 0 && (
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm">
                Suplementos, Cantina e Indumentaria
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {productosCatalogo.map((p) => (
                  <div
                    key={p._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-xs space-y-1"
                  >
                    <div className="text-[10px] uppercase text-zinc-400">
                      {CATEGORIA_LABEL[p.category] || "Producto"}
                    </div>
                    <div className="font-bold text-white">{p.name}</div>
                    <div className="text-lime-400 font-black">
                      ${p.price.toLocaleString("es-AR")}{" "}
                      <span className="text-zinc-400 font-normal">
                        · +{p.pointsAwarded} pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {serviciosCatalogo.length > 0 && (
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-sm">
                Servicios del Gimnasio
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {serviciosCatalogo.map((s) => (
                  <div
                    key={s._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-xs space-y-1"
                  >
                    <div className="font-bold text-white">{s.name}</div>
                    <div className="text-sky-400 font-black">
                      ${s.price.toLocaleString("es-AR")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 6: CONSULTAS A RECEPCIÓN/PROFES Y BUZÓN
         ========================================================= */}
      {tab === "consultas" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white text-sm">
              Consulta Rápida (Recepción o Profesores)
            </h3>
            <form onSubmit={handleEnviarConsulta} className="space-y-3 text-xs">
              <select
                value={msgTargetRole}
                onChange={(e) => setMsgTargetRole(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              >
                <option value="employee">
                  Recepción (Cuotas, turnos, limpieza, horarios)
                </option>
                <option value="trainer">
                  Profesores (Ejercicios, técnica, rutinas)
                </option>
              </select>

              <textarea
                rows={3}
                required
                value={coachMsg}
                onChange={(e) => setCoachMsg(e.target.value)}
                placeholder="Escribí tu consulta o aviso acá..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 outline-none resize-none"
              />

              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Enviar Consulta
              </button>
            </form>

            {localMessages.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-800">
                <div className="text-[11px] font-bold text-zinc-400">
                  Tus consultas recientes (24 hs):
                </div>
                {localMessages.map((m) => (
                  <div
                    key={m._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-1.5"
                  >
                    <p className="text-zinc-200">{m.body}</p>
                    {(m.replies || []).map((r, i) => (
                      <div
                        key={i}
                        className="pl-2.5 border-l-2 border-lime-400 text-lime-300"
                      >
                        <strong>{r.sender?.name || "Staff"}:</strong> {r.body}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white text-sm">
              Buzón de Sugerencias y Reclamos (Administración)
            </h3>
            <form onSubmit={handleEnviarBuzon} className="space-y-3 text-xs">
              <select
                value={fbCategory}
                onChange={(e) => setFbCategory(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              >
                <option value="sugerencia">Sugerencia de mejora</option>
                <option value="reclamo">Reclamo / Inconveniente</option>
                <option value="felicitacion">Felicitación al equipo</option>
              </select>

              <textarea
                rows={3}
                required
                value={fbText}
                onChange={(e) => setFbText(e.target.value)}
                placeholder="Contanos tu sugerencia o reclamo..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 outline-none resize-none"
              />

              <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fbAnon}
                  onChange={(e) => setFbAnon(e.target.checked)}
                />
                <span>Enviar de forma anónima</span>
              </label>

              <button
                type="submit"
                className="bg-sky-400 hover:bg-sky-300 text-zinc-950 font-black px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Enviar a Administración
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 7: MI PERFIL, AVATAR Y CAMBIO DE CONTRASEÑA
         ========================================================= */}
      {tab === "perfil" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handleGuardarPerfil}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center gap-4">
              {user.avatar?.url ? (
                <img
                  src={user.avatar.url}
                  alt={user.name}
                  className="w-16 h-16 rounded-2xl object-cover border border-lime-400/50"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center font-black text-lime-400 text-lg">
                  {(user.name || "CG").slice(0, 2).toUpperCase()}
                </div>
              )}

              <div>
                <div className="font-bold text-white text-sm">{user.name}</div>
                <div className="text-zinc-400">DNI: {user.dni || "S/D"}</div>
                <label className="mt-1.5 inline-flex items-center gap-1.5 bg-zinc-950 border border-zinc-700 hover:border-lime-400 text-lime-300 px-3 py-1.5 rounded-xl cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>
                    {uploadingAvatar ? "Subiendo..." : "Cambiar Foto"}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.heic,.heif"
                    className="hidden"
                    onChange={(e) => handleSubirFotoPerfil(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-zinc-400 mb-1">
                  Nombre y Apellido
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, phone: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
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
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-black px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {savingProfile ? "Guardando..." : "Guardar Datos"}
            </button>
          </form>

          <div className="space-y-4">
            <form
              onSubmit={handleCambiarClave}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3 text-xs"
            >
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-lime-400" /> Cambiar Mi
                Contraseña
              </h3>
              <input
                type="password"
                required
                placeholder="Contraseña actual"
                value={passForm.currentPassword}
                onChange={(e) =>
                  setPassForm({ ...passForm, currentPassword: e.target.value })
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <input
                type="password"
                required
                placeholder="Nueva contraseña (mín. 4 caracteres)"
                value={passForm.newPassword}
                onChange={(e) =>
                  setPassForm({ ...passForm, newPassword: e.target.value })
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 outline-none"
              />
              <button
                type="submit"
                disabled={savingPass}
                className="bg-zinc-800 hover:bg-zinc-700 text-lime-400 font-bold px-4 py-2.5 rounded-xl cursor-pointer"
              >
                {savingPass ? "Actualizando..." : "Actualizar Contraseña"}
              </button>
            </form>

            <InstallAppButton />
          </div>
        </div>
      )}
    </div>
  );
}
