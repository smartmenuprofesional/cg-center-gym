import { useState, useMemo, useEffect, useRef } from "react";
import { Dumbbell, Plus, Trash2, Search, Upload, X } from "lucide-react";
import ConfirmModal from "./ConfirmModal";
import api from "../services/api";

const GRUPOS_BASE = [
  "Piernas y Glúteos",
  "Espalda",
  "Pecho",
  "Hombros y Brazos",
  "Funcional y Core",
  "General",
];

const ESTILOS = {
  lime: {
    btn: "bg-lime-400 hover:bg-lime-300 text-zinc-950",
    chipActivo: "bg-lime-400 text-zinc-950 border-lime-400",
    texto: "text-lime-400",
    bordeHover: "hover:border-lime-400/60",
  },
  sky: {
    btn: "bg-sky-400 hover:bg-sky-300 text-zinc-950",
    chipActivo: "bg-sky-400 text-zinc-950 border-sky-400",
    texto: "text-sky-400",
    bordeHover: "hover:border-sky-400/60",
  },
};

export default function MachinesManagerPanel({
  machines = [],
  onRefresh,
  onPreviewImage,
  notificar,
  accent = "lime",
}) {
  const tema = ESTILOS[accent] || ESTILOS.lime;
  const fileInputRef = useRef(null);

  const [name, setName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState("Piernas y Glúteos");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const [filtroGrupo, setFiltroGrupo] = useState("Todas");
  const [busqueda, setBusqueda] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deletingId, setDeletingId] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const gruposDisponibles = useMemo(() => {
    const set = new Set(GRUPOS_BASE);
    machines.forEach((m) => {
      if (m?.muscleGroup) set.add(m.muscleGroup);
    });
    return Array.from(set);
  }, [machines]);

  const maquinasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return machines.filter((m) => {
      const okGrupo = filtroGrupo === "Todas" || m.muscleGroup === filtroGrupo;
      const okTexto =
        !q ||
        (m.name || "").toLowerCase().includes(q) ||
        (m.muscleGroup || "").toLowerCase().includes(q);
      return okGrupo && okTexto;
    });
  }, [machines, filtroGrupo, busqueda]);

  const limpiarArchivo = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAgregar = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      notificar?.("Ingresá el nombre de la máquina");
      return;
    }
    if (!file) {
      notificar?.("Seleccioná una foto de la máquina");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", name.trim());
      fd.append("muscleGroup", muscleGroup);
      fd.append("description", description.trim());
      fd.append("imagen", file);

      await api.post("/catalog/machines", fd);
      setName("");
      setDescription("");
      limpiarArchivo();
      notificar?.("¡Máquina agregada al catálogo!");
      onRefresh?.();
    } catch (err) {
      notificar?.(err.response?.data?.error || "No se pudo agregar la máquina");
    } finally {
      setSaving(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!confirmDelete) return;
    const machine = confirmDelete;
    setConfirmDelete(null);
    setDeletingId(machine._id);
    try {
      await api.delete(`/catalog/machines/${machine._id}`);
      notificar?.(`Máquina "${machine.name}" eliminada del catálogo`);
      onRefresh?.();
    } catch (err) {
      notificar?.(
        err.response?.data?.error || "No se pudo eliminar la máquina",
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="space-y-5">
      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Quitar máquina del catálogo"
        message={
          confirmDelete
            ? `¿Querés eliminar "${confirmDelete.name}" del catálogo? Dejará de aparecer al armar nuevas rutinas (las rutinas ya creadas conservan su registro).`
            : ""
        }
        confirmText="Sí, eliminar"
        variant="danger"
        onConfirm={confirmarEliminar}
        onCancel={() => setConfirmDelete(null)}
      />

      {/* Alta de nueva máquina */}
      <form
        onSubmit={handleAgregar}
        className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
      >
        <div>
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Dumbbell className={`w-4 h-4 ${tema.texto}`} /> Agregar Nueva
            Máquina al Catálogo
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Se guarda en la nube y aparece al instante en el armador de rutinas
            de socios y profesores.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Nombre *</label>
            <input
              type="text"
              required
              placeholder="Ej: Prensa Horizontal"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">Grupo Muscular</label>
            <select
              value={muscleGroup}
              onChange={(e) => setMuscleGroup(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white outline-none"
            >
              {gruposDisponibles.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-zinc-400 mb-1">
              Descripción / Nota (opcional)
            </label>
            <input
              type="text"
              placeholder="Ej: Ajuste de asiento atrás"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-white outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="bg-zinc-950 border border-zinc-700 hover:border-zinc-500 text-zinc-200 text-xs font-bold px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className={`w-4 h-4 ${tema.texto}`} />
            <span>{file ? "Cambiar foto" : "Subir foto *"}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          {previewUrl && (
            <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl p-1.5 pr-2.5">
              <img
                src={previewUrl}
                alt="Vista previa"
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="text-[11px] text-zinc-300 max-w-[160px] truncate">
                {file?.name}
              </span>
              <button
                type="button"
                onClick={limpiarArchivo}
                className="text-zinc-500 hover:text-red-400 cursor-pointer"
                title="Quitar foto seleccionada"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className={`${tema.btn} disabled:opacity-50 font-black text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ml-auto`}
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? "Subiendo..." : "Agregar Máquina"}</span>
          </button>
        </div>
      </form>

      {/* Listado y baja */}
      <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-white text-base">
            Máquinas Cargadas ({maquinasFiltradas.length} / {machines.length})
          </h3>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre o grupo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-8 pr-3 py-2 text-xs text-white outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["Todas", ...gruposDisponibles].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setFiltroGrupo(g)}
              className={`text-[11px] font-bold px-3 py-1.5 rounded-xl border transition cursor-pointer ${
                filtroGrupo === g
                  ? tema.chipActivo
                  : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white"
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {maquinasFiltradas.length === 0 ? (
          <div className="text-xs text-zinc-500 text-center py-8 bg-zinc-950 border border-zinc-800 rounded-2xl">
            No se encontraron máquinas con ese filtro.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {maquinasFiltradas.map((m) => (
              <div
                key={m._id}
                className={`bg-zinc-950 border border-zinc-800 ${tema.bordeHover} rounded-2xl overflow-hidden flex items-center gap-3 p-2.5 transition`}
              >
                {m.image?.url ? (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewImage?.({
                        url: m.image.url,
                        title: m.name,
                      })
                    }
                    className="shrink-0 cursor-pointer"
                    title="Ver foto ampliada"
                  >
                    <img
                      src={m.image.url}
                      alt={m.name}
                      className="w-16 h-16 rounded-xl object-cover border border-zinc-700"
                    />
                  </button>
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                    <Dumbbell className="w-5 h-5 text-zinc-600" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-bold text-white text-sm truncate">
                    {m.name}
                  </div>
                  <div className={`text-[11px] font-semibold ${tema.texto}`}>
                    {m.muscleGroup || "General"}
                  </div>
                  {m.description && (
                    <div className="text-[11px] text-zinc-500 truncate">
                      {m.description}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={deletingId === m._id}
                  onClick={() => setConfirmDelete(m)}
                  className="p-2 rounded-xl text-zinc-500 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-40 shrink-0 cursor-pointer"
                  title="Eliminar máquina"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
