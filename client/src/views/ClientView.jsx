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

const nombreProfe = (name = "") =>
  `Prof. ${String(name)
    .replace(/^((prof\.?|profe)\s+)+/i, "")
    .trim()}`;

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
  const [fbContact, setFbContact] = useState("");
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

  useEffect(() => {
    setProfileForm({
      name: user.name || "",
      phone: user.phone || "",
      email: user.email || "",
    });
  }, [user._id, user.name, user.phone, user.email]);

  const rankingIniciado = Boolean(siteConfig?.annualRankingStarted);
  const hayDesafioActivo = Boolean(challengesData?.hasActiveChallenge);
  const puntosActivos = rankingIniciado || hayDesafioActivo;

  const annualChallengeTitle = siteConfig?.annualChallengeTitle || "";
  const annualChallengePrize = siteConfig?.annualChallengePrize || "";
  const annualChallengeEndDate = siteConfig?.annualChallengeEndDate || "";

  const pointsClassBooking = siteConfig?.pointsConfig?.classBooking ?? 15;
  const pointsCommunityPost = siteConfig?.pointsConfig?.communityPost ?? 20;

  const premiosCanjeables = products.filter(
    (p) =>
      p.itemType !== "service" &&
      p.category !== "servicios" &&
      p.isRedeemable &&
      (p.redeemCostPoints || 0) > 0,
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
        dateStr: fecha,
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
      await api.post(`/classes/${clsId}/cancel`, { date: dateStr, dateStr });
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
    const mensajeFinal = fbContact.trim()
      ? `${fbText.trim()}\n\n📱 Contacto opcional: ${fbContact.trim()}`
      : fbText.trim();
    try {
      await api.post("/ops/feedback", {
        category: fbCategory,
        message: mensajeFinal,
        isAnonymous: fbAnon,
      });
      setFbText("");
      setFbContact("");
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
  const recentWinners = challengesData?.recentWinners || [];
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
                    {nombreProfe(pr.name)}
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
                              ? `Armada por: ${nombreProfe(rutina.trainer.name)}`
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
                                  onPreviewImage?.({
                                    url: ej.machineImage.url,
                                    title: ej.name,
                                  })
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
                              : puntosActivos && pointsClassBooking > 0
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
          annualRankingStarted={puntosActivos}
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

          {/* Ganadores proclamados en las últimas 24 horas (visible para todos) */}
          {recentWinners.length > 0 && (
            <div className="space-y-2.5">
              {recentWinners.map((rw) => (
                <div
                  key={rw._id}
                  className="bg-gradient-to-r from-amber-400/20 via-amber-500/10 to-zinc-900 border border-amber-400/60 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-black uppercase bg-amber-400 text-zinc-950 px-2.5 py-0.5 rounded-full">
                      🏆 Ganador Oficial · Últimas 24 hs
                    </span>
                    <div className="font-black text-white text-sm sm:text-base pt-1">
                      {rw.winner?.name || "Sin participantes"} ganó "{rw.title}"
                    </div>
                    <div className="text-amber-300 font-semibold">
                      Premio: {rw.prize} · Puntaje: {rw.winner?.points ?? 0} pts
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Desafíos Semanales o Mensuales Activos */}
          {activeChallenges.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {activeChallenges.map((ch) => (
                <div
                  key={ch._id}
                  className="bg-gradient-to-br from-amber-400/15 to-zinc-900 border border-amber-400/40 rounded-2xl p-4"
                >
                  <span className="text-[10px] font-black uppercase bg-amber-400 text-zinc-950 px-2 py-0.5 rounded-full">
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
                  <div className="text-xs text-amber-300 font-semibold mt-0.5">
                    Premio: {ch.prize}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-1">
                    Cierra: {new Date(ch.endDate).toLocaleDateString("es-AR")}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Banner oficial del Desafío Anual y sus Premios */}
          {(annualChallengeTitle ||
            annualChallengePrize ||
            annualChallengeEndDate) && (
            <div className="bg-gradient-to-r from-lime-400/15 via-zinc-900 to-zinc-900 border border-lime-400/50 rounded-2xl p-5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase bg-lime-400 text-zinc-950 px-2.5 py-0.5 rounded-full">
                  Desafío Anual Oficial
                </span>
                {annualChallengeEndDate && (
                  <span className="text-xs font-bold text-zinc-300">
                    Cierre de temporada:{" "}
                    <strong className="text-lime-400">
                      {annualChallengeEndDate.split("-").reverse().join("/")}
                    </strong>
                  </span>
                )}
              </div>
              {annualChallengeTitle && (
                <h4 className="font-black text-white text-base sm:text-lg">
                  {annualChallengeTitle}
                </h4>
              )}
              {annualChallengePrize && (
                <p className="text-xs sm:text-sm text-lime-300 font-semibold">
                  🏆 Premios: {annualChallengePrize}
                </p>
              )}
            </div>
          )}

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-base">
              Tabla Anual de Socios — Todos los Socios ({ranking.length})
            </h3>
            <p className="text-xs text-zinc-400">
              {rankingIniciado
                ? "Todo lo que sumás durante el año (incluidos los puntos ganados durante desafíos semanales o mensuales) se acumula en esta tabla hasta el cierre anual."
                : "La Tabla Anual se encuentra en pausa aguardando el inicio oficial de temporada."}
            </p>
            <div className="divide-y divide-zinc-800">
              {ranking.map((r, i) => (
                <div
                  key={r._id}
                  className={`py-2.5 px-2 flex items-center justify-between text-xs ${
                    String(r._id) === String(user._id)
                      ? "bg-lime-400/10 rounded-xl font-bold"
                      : ""
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 text-zinc-400 font-black">
                      #{i + 1}
                    </span>
                    <span className="text-white">{r.name}</span>
                  </div>
                  <span className="font-black text-lime-400">
                    {r.points?.annual ?? 0} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 5: TIENDA Y CANJES (PRODUCTOS + SERVICIOS)
         ========================================================= */}
      {tab === "tienda" && (
        <div className="space-y-6">
          <div className="bg-zinc-900/85 border border-sky-400/35 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-sky-400" /> Premios Canjeables
                  por Puntos
                </h3>
                <p className="text-xs text-zinc-400">
                  Tus puntos canjeables disponibles:{" "}
                  <strong className="text-sky-400">
                    {puntosCanjeablesSocio} pts
                  </strong>
                  . Pedí tu canje en recepción sin perder tu puesto en el
                  Ranking Anual.
                </p>
              </div>
            </div>

            {premiosCanjeables.length === 0 ? (
              <div className="text-xs text-zinc-500">
                Por el momento no hay premios cargados para canje.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {premiosCanjeables.map((p) => {
                  const alcanza = puntosCanjeablesSocio >= p.redeemCostPoints;
                  return (
                    <div
                      key={p._id}
                      className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="text-[11px] uppercase text-zinc-500 font-bold">
                          {CATEGORIA_LABEL[p.category] || p.category}
                        </div>
                        <div className="font-bold text-white text-sm mt-0.5">
                          {p.name}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-zinc-900">
                        <span className="text-sm font-black text-sky-400">
                          {p.redeemCostPoints} pts
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                            !p.isAvailable
                              ? "bg-red-500/20 text-red-300"
                              : alcanza
                                ? "bg-lime-400/20 text-lime-300"
                                : "bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          {!p.isAvailable
                            ? "Sin stock"
                            : alcanza
                              ? "¡Te alcanza! Canjeá en recepción"
                              : `Te faltan ${p.redeemCostPoints - puntosCanjeablesSocio} pts`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-lime-400" /> Catálogo de
              Productos y Precios
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {productosCatalogo.map((p) => (
                <div
                  key={p._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="uppercase text-zinc-500 font-bold">
                      {CATEGORIA_LABEL[p.category] || p.category}
                    </span>
                    <span
                      className={`font-bold ${
                        p.isAvailable ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {p.isAvailable ? "Disponible" : "Agotado"}
                    </span>
                  </div>
                  <div className="font-bold text-white text-sm">{p.name}</div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-base font-black text-lime-400">
                      ${p.price.toLocaleString("es-AR")}
                    </span>
                    {puntosActivos && (p.pointsAwarded || 0) > 0 && (
                      <span className="text-[11px] bg-lime-400/15 text-lime-300 font-bold px-2 py-0.5 rounded-full">
                        +{p.pointsAwarded} pts
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {serviciosCatalogo.length > 0 && (
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h3 className="font-bold text-white text-base">
                Servicios del Gimnasio (Nutrición, Masajes, Gabinete)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {serviciosCatalogo.map((s) => (
                  <div
                    key={s._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-1"
                  >
                    <div className="text-[10px] font-black uppercase text-sky-400">
                      Servicio · Consultá turnos en recepción
                    </div>
                    <div className="font-bold text-white text-sm">{s.name}</div>
                    <div className="text-base font-black text-lime-400">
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
          PESTAÑA 6: CONSULTAS Y BUZÓN
         ========================================================= */}
      {tab === "consultas" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={handleEnviarConsulta}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-bold text-white text-base">
                Consulta Directa a Recepción o Profesores
              </h3>
              <p className="text-xs text-zinc-400">
                Elegí a quién va dirigida tu consulta y te responderán por este
                mismo medio.
              </p>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setMsgTargetRole("employee")}
                  className={`py-2.5 px-3 rounded-xl font-bold border cursor-pointer ${
                    msgTargetRole === "employee"
                      ? "bg-lime-400 text-zinc-950 border-lime-400"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400"
                  }`}
                >
                  Para Recepción / Admin
                </button>
                <button
                  type="button"
                  onClick={() => setMsgTargetRole("trainer")}
                  className={`py-2.5 px-3 rounded-xl font-bold border cursor-pointer ${
                    msgTargetRole === "trainer"
                      ? "bg-lime-400 text-zinc-950 border-lime-400"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400"
                  }`}
                >
                  Para Profesores
                </button>
              </div>

              <textarea
                rows={3}
                required
                placeholder="Escribí tu consulta sobre cuotas, horarios, clases o ejercicios..."
                value={coachMsg}
                onChange={(e) => setCoachMsg(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
              />
              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Enviar Consulta
              </button>
            </form>

            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h4 className="font-bold text-white text-sm">
                Historial de Consultas y Respuestas ({localMessages.length})
              </h4>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {localMessages.length === 0 ? (
                  <div className="text-xs text-zinc-500">
                    Aún no enviaste consultas.
                  </div>
                ) : (
                  localMessages.map((m) => (
                    <div
                      key={m._id}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span className="font-bold text-lime-400">
                          {String(m.sender?._id || m.sender) ===
                          String(user._id)
                            ? m.targetRole === "trainer"
                              ? "Para Profesores"
                              : "Para Recepción"
                            : m.sender?.role === "admin" ||
                                m.sender?.role === "superadmin"
                              ? "Aviso de CG Center Gym"
                              : `De ${m.sender?.name || "Staff CG"}`}
                        </span>
                        <span>
                          {new Date(m.createdAt).toLocaleDateString("es-AR")}
                        </span>
                      </div>
                      {m.subject && (
                        <div className="font-bold text-white">{m.subject}</div>
                      )}
                      <p className="text-zinc-200">{m.body}</p>

                      {(m.replies || []).map((rep, idx) => (
                        <div
                          key={rep._id || idx}
                          className="bg-zinc-900 border-l-2 border-lime-400 p-2.5 rounded-r-lg text-zinc-300"
                        >
                          <div className="text-[10px] font-bold text-lime-400 flex items-center justify-between gap-2">
                            <span>
                              Respuesta de{" "}
                              {rep.sender?.role === "admin" ||
                              rep.sender?.role === "superadmin"
                                ? "CG Center Gym"
                                : rep.sender?.name ||
                                  rep.senderName ||
                                  "CG Center Gym"}
                              :
                            </span>
                            {rep.createdAt && (
                              <span className="font-normal text-zinc-500">
                                {new Date(rep.createdAt).toLocaleDateString(
                                  "es-AR",
                                )}
                              </span>
                            )}
                          </div>
                          <p>{rep.body}</p>
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleEnviarBuzon}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3 h-fit"
          >
            <h3 className="font-bold text-white text-base">
              Buzón de Sugerencias y Quejas
            </h3>
            <p className="text-xs text-zinc-400">
              Tu mensaje llega directamente a la Administración del gimnasio.
            </p>
            <select
              value={fbCategory}
              onChange={(e) => setFbCategory(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
            >
              <option value="sugerencia">Sugerencia o idea</option>
              <option value="queja">Queja o reclamo</option>
              <option value="felicitacion">Felicitación</option>
            </select>
            <textarea
              rows={4}
              required
              placeholder="Contanos qué podemos mejorar..."
              value={fbText}
              onChange={(e) => setFbText(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
            />
            <input
              type="text"
              placeholder="Número de contacto / WhatsApp (opcional, por si querés que te respondamos)"
              value={fbContact}
              onChange={(e) => setFbContact(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
            />
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={fbAnon}
                onChange={(e) => setFbAnon(e.target.checked)}
              />
              <span>Enviar de forma anónima</span>
            </label>
            <button
              type="submit"
              className="bg-sky-400 hover:bg-sky-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
            >
              Enviar al Buzón
            </button>
          </form>
        </div>
      )}
      {/* =========================================================
          PESTAÑA 7: MI PERFIL
         ========================================================= */}
      {tab === "perfil" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleGuardarPerfil}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <User className="w-4 h-4 text-lime-400" /> Mis Datos Personales y
              Foto
            </h3>

            <div className="flex items-center gap-4">
              {user.avatar?.url ? (
                <img
                  src={user.avatar.url}
                  alt={user.name}
                  className="w-16 h-16 rounded-full object-cover border-2 border-lime-400"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center font-black text-xl text-lime-400">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
              )}

              <label className="bg-zinc-950 border border-zinc-700 hover:border-lime-400 text-xs font-bold px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer">
                <Camera className="w-4 h-4 text-lime-400" />
                <span>
                  {uploadingAvatar ? "Subiendo..." : "Cambiar Foto de Perfil"}
                </span>
                <input
                  type="file"
                  accept="image/*,.heic,.heif"
                  disabled={uploadingAvatar}
                  onChange={(e) => handleSubirFotoPerfil(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">DNI</label>
                <input
                  type="text"
                  disabled
                  value={user.dni || ""}
                  className="w-full bg-zinc-950/60 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-zinc-500"
                />
              </div>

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
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="text"
                  placeholder="Ej: 381 555-1234"
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, phone: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  placeholder="tu@correo.com"
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, email: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? "Guardando..." : "Guardar Datos"}
            </button>
          </form>

          <div className="space-y-6">
            <form
              onSubmit={handleCambiarClave}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
            >
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" /> Cambiar Mi
                Contraseña
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Contraseña Actual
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
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Nueva Contraseña (mínimo 4 caracteres)
                  </label>
                  <input
                    type="password"
                    required
                    value={passForm.newPassword}
                    onChange={(e) =>
                      setPassForm({ ...passForm, newPassword: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={savingPass}
                  className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  {savingPass ? "Actualizando..." : "Actualizar Contraseña"}
                </button>

                {onOpenChangePassword && (
                  <button
                    type="button"
                    onClick={onOpenChangePassword}
                    className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
                  >
                    Abrir asistente de clave
                  </button>
                )}
              </div>
            </form>

            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-2">
              <h3 className="font-bold text-white text-sm">
                Acceso Directo en tu Celular
              </h3>
              <p className="text-xs text-zinc-400">
                Instalá la app de CG Center Gym en la pantalla principal de tu
                teléfono para entrar más rápido.
              </p>
              <InstallAppButton />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
