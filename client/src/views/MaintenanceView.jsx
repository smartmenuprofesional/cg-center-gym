import { useState } from "react";
import {
  Wrench,
  MessageCircle,
  ThumbsUp,
  CheckSquare,
  Square,
  AlertTriangle,
  Send,
  Eye,
  Menu,
  X,
} from "lucide-react";
import StaffChatPanel from "../components/StaffChatPanel";
import CommunityFeedPanel from "../components/CommunityFeedPanel";
import api from "../services/api";

const TAREAS_DIARIAS = [
  "Desinfección y limpieza de tapizados y bancos",
  "Revisión de cables, poleas y mosquetones",
  "Orden de discos, barras y mancuernas en racks",
  "Control de higiene en vestuarios y duchas",
];

export default function MaintenanceView({
  user,
  machines = [],
  staffUsers = [],
  posts = [],
  staffChatMessages = [],
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [tab, setTab] = useState("sala");
  const [menuMovil, setMenuMovil] = useState(false);
  const [tareasHechas, setTareasHechas] = useState([]);
  const [reportMachine, setReportMachine] = useState("");
  const [reportDetail, setReportDetail] = useState("");

  const toggleTarea = (tarea) => {
    setTareasHechas((prev) =>
      prev.includes(tarea) ? prev.filter((t) => t !== tarea) : [...prev, tarea],
    );
  };

  const handleReportarNovedad = async (e) => {
    e.preventDefault();
    if (!reportDetail.trim()) return;
    const adminUser = staffUsers.find((u) => u.role === "admin");
    if (!adminUser) {
      notificar("No se encontró cuenta de Administración");
      return;
    }

    try {
      const fd = new FormData();
      fd.append("recipientId", adminUser._id);
      fd.append(
        "body",
        `🔧 Reporte Mantenimiento${
          reportMachine ? ` (${reportMachine})` : ""
        }: ${reportDetail.trim()}`,
      );
      await api.post("/ops/staff-chat", fd);
      setReportMachine("");
      setReportDetail("");
      notificar("Reporte enviado al chat privado de Administración");
      onRefresh();
    } catch {
      notificar("No se pudo enviar el reporte");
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

  const TABS_MANT = [
    { id: "sala", label: "Cuidado de Sala", icon: Wrench },
    { id: "chat", label: "Chat CG Center", icon: MessageCircle },
    { id: "comunidad", label: "Comunidad", icon: ThumbsUp },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-zinc-900/90 border border-lime-400/30 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase text-lime-400">
            Cuidado de Sala y Equipamiento · CG Center Gym
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
            Hola {user.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setMenuMovil(!menuMovil)}
          className="sm:hidden bg-lime-400 text-zinc-950 font-black text-xs px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
        >
          {menuMovil ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>Menú</span>
        </button>
      </div>

      {menuMovil && (
        <div className="sm:hidden bg-zinc-900 border border-lime-400/40 rounded-2xl p-2 space-y-1.5">
          {TABS_MANT.map((t) => {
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

      <div className="hidden sm:grid sm:grid-cols-3 gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {TABS_MANT.map((t) => {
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
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "sala" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Checklist del turno */}
            <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-white text-base">
                Control Diario del Turno
              </h3>
              <div className="space-y-2">
                {TAREAS_DIARIAS.map((tarea) => {
                  const hecha = tareasHechas.includes(tarea);
                  return (
                    <button
                      key={tarea}
                      type="button"
                      onClick={() => toggleTarea(tarea)}
                      className={`w-full flex items-center gap-2.5 p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                        hecha
                          ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300 line-through"
                          : "bg-zinc-950 border-zinc-800 text-zinc-200"
                      }`}
                    >
                      {hecha ? (
                        <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-zinc-500 shrink-0" />
                      )}
                      <span>{tarea}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reporte directo a Administración */}
            <form
              onSubmit={handleReportarNovedad}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" /> Reportar
                Novedad o Repuesto a Administración
              </h3>

              <select
                value={reportMachine}
                onChange={(e) => setReportMachine(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs outline-none"
              >
                <option value="">Seleccionar máquina (opcional)...</option>
                {machines.map((m) => (
                  <option key={m._id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>

              <textarea
                rows={3}
                required
                value={reportDetail}
                onChange={(e) => setReportDetail(e.target.value)}
                placeholder="Ej: Ajustar cable de polea alta o reponer insumo..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs outline-none resize-none"
              />

              <button
                type="submit"
                className="bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Enviar Aviso a Administración
              </button>
            </form>
          </div>

          {/* Catálogo visual de máquinas */}
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm">
              Inventario Visual de Máquinas ({machines.length})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {machines.map((m) => (
                <button
                  key={m._id}
                  type="button"
                  onClick={() =>
                    onPreviewImage?.({ url: m.image?.url, title: m.name })
                  }
                  className="bg-zinc-950 border border-zinc-800 hover:border-lime-400 rounded-xl p-2 text-left space-y-1.5 cursor-pointer group"
                >
                  <div className="relative h-20 rounded-lg overflow-hidden bg-zinc-900">
                    <img
                      src={m.image?.url}
                      alt={m.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white">
                      <Eye className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-zinc-200 line-clamp-1">
                    {m.name}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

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

      {tab === "comunidad" && (
        <div className="max-w-2xl mx-auto space-y-4">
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
    </div>
  );
}
