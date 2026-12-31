import { useState, useEffect } from "react";
import { X, Save, Plus, Trash2 } from "lucide-react";
import api from "../services/api";

export default function RoutineEditorModal({
  routine,
  onClose,
  onSaved,
  notificar,
}) {
  const [title, setTitle] = useState("");
  const [exercises, setExercises] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!routine) return;
    setTitle(routine.title || "");
    setExercises(
      (routine.exercises || []).map((ex) => ({
        _id: ex._id,
        name: ex.name || "",
        sets: ex.sets ?? "4",
        reps: ex.reps ?? "12",
        weight: ex.weight ?? "",
        notes: ex.notes ?? "",
        machineImage: ex.machineImage || { url: "", public_id: "" },
        completed: Boolean(ex.completed),
      })),
    );
  }, [routine]);

  if (!routine) return null;

  const updateExercise = (idx, field, value) => {
    setExercises((prev) =>
      prev.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex)),
    );
  };

  const addExercise = () => {
    setExercises((prev) => [
      ...prev,
      {
        name: "",
        sets: "4",
        reps: "12",
        weight: "",
        notes: "",
        completed: false,
      },
    ]);
  };

  const removeExercise = (idx) => {
    setExercises((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const limpias = exercises.filter((ex) => ex.name.trim());
    if (!title.trim() || limpias.length === 0) {
      notificar?.("Ingresá un título y al menos un ejercicio");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put(`/routines/${routine._id}`, {
        title: title.trim(),
        exercises: limpias,
      });
      notificar?.("Rutina actualizada");
      onSaved?.(data.routine);
      onClose?.();
    } catch (err) {
      notificar?.(
        err.response?.data?.error || "No se pudo actualizar la rutina",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-zinc-900 border border-lime-400/40 rounded-3xl p-5 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white">Editar Rutina</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-zinc-400 mb-1 font-bold">Título</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white outline-none"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-300">Ejercicios</span>
            <button
              type="button"
              onClick={addExercise}
              className="bg-zinc-800 hover:bg-zinc-700 text-lime-400 font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Agregar
            </button>
          </div>

          {exercises.map((ex, idx) => (
            <div
              key={ex._id || idx}
              className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
            >
              <input
                type="text"
                placeholder="Ejercicio"
                value={ex.name}
                onChange={(e) => updateExercise(idx, "name", e.target.value)}
                className="sm:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-white"
              />
              <input
                type="text"
                placeholder="Series"
                value={ex.sets}
                onChange={(e) => updateExercise(idx, "sets", e.target.value)}
                className="sm:col-span-2 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-white"
              />
              <input
                type="text"
                placeholder="Reps"
                value={ex.reps}
                onChange={(e) => updateExercise(idx, "reps", e.target.value)}
                className="sm:col-span-2 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-white"
              />
              <input
                type="text"
                placeholder="Peso"
                value={ex.weight}
                onChange={(e) => updateExercise(idx, "weight", e.target.value)}
                className="sm:col-span-3 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-white"
              />
              <button
                type="button"
                onClick={() => removeExercise(idx)}
                className="sm:col-span-1 text-zinc-500 hover:text-red-400 flex justify-center"
                title="Quitar ejercicio"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 font-bold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-lime-400 text-zinc-950 font-black inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />{" "}
            {saving ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </form>
    </div>
  );
}
