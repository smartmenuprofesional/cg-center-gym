import { useState } from "react";
import { Plus, Trash2, Check, Eye, Search, Dumbbell } from "lucide-react";

export default function MachineRoutineBuilder({
  machines = [],
  students = [],
  isClientSelf = false,
  onSaveRoutine,
  onPreviewImage,
}) {
  const [clientId, setClientId] = useState(students[0]?._id || "");
  const [title, setTitle] = useState("");
  const [filtroNombre, setFiltroNombre] = useState("");
  const [selectedExercises, setSelectedExercises] = useState([]);
  const [customName, setCustomName] = useState("");
  const [customSets, setCustomSets] = useState("3");
  const [customReps, setCustomReps] = useState("12");
  const [customWeight, setCustomWeight] = useState("");
  const [saving, setSaving] = useState(false);

  const q = filtroNombre.trim().toLowerCase();
  const maquinasVisibles = q
    ? machines.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.muscleGroup && m.muscleGroup.toLowerCase().includes(q)),
      )
    : machines;

  const toggleMaquinaEnRutina = (machine) => {
    const existe = selectedExercises.some((ex) => ex.machineId === machine._id);
    if (existe) {
      setSelectedExercises((prev) =>
        prev.filter((ex) => ex.machineId !== machine._id),
      );
    } else {
      setSelectedExercises((prev) => [
        ...prev,
        {
          machineId: machine._id,
          isCustom: false,
          name: machine.name,
          sets: "4",
          reps: "10",
          weight: "",
          machineImage: machine.image,
        },
      ]);
    }
  };

  const agregarEjercicioLibre = () => {
    const nombre = customName.trim();
    if (!nombre) return;
    setSelectedExercises((prev) => [
      ...prev,
      {
        machineId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isCustom: true,
        name: nombre,
        sets: customSets.trim() || "3",
        reps: customReps.trim() || "12",
        weight: customWeight.trim(),
        machineImage: null,
      },
    ]);
    setCustomName("");
    setCustomWeight("");
  };

  const updateCampo = (idx, field, value) => {
    setSelectedExercises((prev) => {
      const copia = [...prev];
      copia[idx] = { ...copia[idx], [field]: value };
      return copia;
    });
  };

  const quitarEjercicio = (idx) => {
    setSelectedExercises((prev) => prev.filter((_, i) => i !== idx));
  };

  const targetClientId = isClientSelf
    ? undefined
    : clientId || students[0]?._id || "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || selectedExercises.length === 0) return;
    if (!isClientSelf && !targetClientId) return;

    setSaving(true);
    try {
      await onSaveRoutine({
        title: title.trim(),
        clientId: targetClientId,
        exercises: selectedExercises.map(
          ({ name, sets, reps, weight, machineImage }) => {
            const ex = { name, sets, reps, weight };
            if (machineImage?.url) {
              ex.machineImage = machineImage;
            }
            return ex;
          },
        ),
      });
      setTitle("");
      setSelectedExercises([]);
      setCustomName("");
      setCustomWeight("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-5"
    >
      <div>
        <h3 className="font-bold text-white text-base">
          {isClientSelf
            ? "Armar Mi Propia Rutina · CG Center Gym"
            : "Constructor Rápido de Rutinas · Sala Av. Roca 523"}
        </h3>
        <p className="text-xs text-zinc-400 mt-0.5">
          Tocá las fotos de las máquinas que querés incluir o sumá ejercicios
          libres sin máquina.
        </p>
      </div>

      {/* Datos principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {!isClientSelf && (
          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Alumno / Socio
            </label>
            <select
              value={targetClientId}
              onChange={(e) => setClientId(e.target.value)}
              disabled={students.length === 0}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm outline-none disabled:opacity-50"
            >
              {students.length === 0 ? (
                <option value="">No hay socios activos para asignar</option>
              ) : (
                students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <div className={isClientSelf ? "sm:col-span-2" : ""}>
          <label className="block text-xs text-zinc-400 mb-1">
            Nombre de la Rutina
          </label>
          <input
            type="text"
            required
            placeholder="Ej: Día 1 · Tren Inferior / Día 2 · Espalda y Pecho"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3 py-2.5 text-sm outline-none"
          />
        </div>
      </div>

      {/* Buscador rápido + Fotos de máquinas */}
      <div className="space-y-2.5">
        <div className="relative max-w-xs">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={filtroNombre}
            onChange={(e) => setFiltroNombre(e.target.value)}
            placeholder="Filtrar por nombre o grupo muscular..."
            className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-8 pr-3 py-1.5 text-xs outline-none"
          />
        </div>

        {maquinasVisibles.length === 0 ? (
          <div className="text-xs text-zinc-500 bg-zinc-950 border border-zinc-800 rounded-xl p-3">
            No se encontraron máquinas para mostrar. Podés cargar ejercicios
            libres acá abajo.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 max-h-96 overflow-y-auto pr-1">
            {maquinasVisibles.map((m) => {
              const marcada = selectedExercises.some(
                (ex) => ex.machineId === m._id,
              );
              return (
                <button
                  key={m._id}
                  type="button"
                  onClick={() => toggleMaquinaEnRutina(m)}
                  className={`group relative text-left rounded-xl p-2 border transition cursor-pointer flex flex-col gap-1.5 ${
                    marcada
                      ? "bg-lime-400/15 border-lime-400 text-white"
                      : "bg-zinc-950/90 border-zinc-800 hover:border-zinc-600 text-zinc-200"
                  }`}
                >
                  <div className="relative w-full h-24 rounded-lg overflow-hidden bg-zinc-900">
                    <img
                      src={m.image?.url}
                      alt={m.name}
                      className="w-full h-full object-cover"
                    />
                    {marcada && (
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-lime-400 text-zinc-950 flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-bold leading-tight line-clamp-2">
                    {m.name}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Ejercicio libre sin máquina / sin foto */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2.5">
        <div className="text-xs font-bold text-white flex items-center gap-1.5">
          <Dumbbell className="w-3.5 h-3.5 text-lime-400" /> Agregar ejercicio
          libre (sin máquina / sin foto)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
          <input
            type="text"
            placeholder="Ej: Plancha abdominal, Dominadas, Bici 15 min..."
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                agregarEjercicioLibre();
              }
            }}
            className="sm:col-span-5 bg-zinc-900 border border-zinc-700 focus:border-lime-400 rounded-xl px-3 py-2 outline-none"
          />
          <input
            type="text"
            placeholder="Series"
            value={customSets}
            onChange={(e) => setCustomSets(e.target.value)}
            className="sm:col-span-2 bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 text-center outline-none"
          />
          <input
            type="text"
            placeholder="Reps / Tiempo"
            value={customReps}
            onChange={(e) => setCustomReps(e.target.value)}
            className="sm:col-span-2 bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-2 text-center outline-none"
          />
          <input
            type="text"
            placeholder="Peso (opc.)"
            value={customWeight}
            onChange={(e) => setCustomWeight(e.target.value)}
            className="sm:col-span-1 bg-zinc-900 border border-zinc-700 rounded-xl px-2 py-2 text-center outline-none"
          />
          <button
            type="button"
            onClick={agregarEjercicioLibre}
            disabled={!customName.trim()}
            className="sm:col-span-2 bg-zinc-800 hover:bg-lime-400 hover:text-zinc-950 disabled:opacity-40 text-lime-300 font-bold rounded-xl py-2 px-3 inline-flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Sumar
          </button>
        </div>
      </div>

      {/* Lista de ejercicios elegidos */}
      {selectedExercises.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-zinc-800">
          <div className="text-xs font-bold text-lime-400">
            Ejercicios en la rutina ({selectedExercises.length}) · Ajustá series
            y repeticiones:
          </div>

          {selectedExercises.map((ex, idx) => (
            <div
              key={ex.machineId}
              className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-[180px] flex-1">
                {ex.machineImage?.url ? (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewImage?.({
                        url: ex.machineImage.url,
                        title: ex.name,
                      })
                    }
                    className="relative w-12 h-12 rounded-lg overflow-hidden border border-zinc-700 shrink-0 cursor-pointer group"
                    title="Agrandar foto de máquina"
                  >
                    <img
                      src={ex.machineImage.url}
                      alt={ex.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white">
                      <Eye className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center text-lime-400 shrink-0">
                    <Dumbbell className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="font-bold text-xs text-white flex flex-wrap items-center gap-1.5">
                    <span className="text-zinc-500">{idx + 1}.</span>
                    <span>{ex.name}</span>
                    {ex.isCustom && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-semibold">
                        Libre
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-16">
                  <label className="block text-[10px] text-zinc-500">
                    Series
                  </label>
                  <input
                    type="text"
                    value={ex.sets}
                    onChange={(e) => updateCampo(idx, "sets", e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-center outline-none"
                  />
                </div>
                <div className="w-16">
                  <label className="block text-[10px] text-zinc-500">
                    Reps
                  </label>
                  <input
                    type="text"
                    value={ex.reps}
                    onChange={(e) => updateCampo(idx, "reps", e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-center outline-none"
                  />
                </div>
                <div className="w-20">
                  <label className="block text-[10px] text-zinc-500">
                    Peso
                  </label>
                  <input
                    type="text"
                    placeholder="Opcional"
                    value={ex.weight}
                    onChange={(e) => updateCampo(idx, "weight", e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-center outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => quitarEjercicio(idx)}
                  className="p-2 text-zinc-500 hover:text-red-400 cursor-pointer mt-3"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          <button
            type="submit"
            disabled={saving || (!isClientSelf && !targetClientId)}
            className="bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-bold text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {saving ? "Guardando rutina..." : "Guardar Rutina"}
          </button>
        </div>
      )}
    </form>
  );
}
