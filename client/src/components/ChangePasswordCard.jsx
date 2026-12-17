import { useState } from "react";
import { KeyRound } from "lucide-react";
import api from "../services/api";

export default function ChangePasswordCard({ notificar }) {
  const [passForm, setPassForm] = useState({
    currentPassword: "",
    newPassword: "",
  });
  const [savingPass, setSavingPass] = useState(false);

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

  return (
    <form
      onSubmit={handleCambiarClave}
      className="max-w-lg bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
    >
      <h3 className="font-bold text-white text-base flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-amber-400" /> Cambiar Mi Contraseña
      </h3>
      <p className="text-xs text-zinc-400">
        Elegí una clave personal y privada para tu cuenta de acceso.
      </p>
      <div className="space-y-3 text-xs">
        <div>
          <label className="block text-zinc-400 mb-1">Contraseña Actual</label>
          <input
            type="password"
            required
            value={passForm.currentPassword}
            onChange={(e) =>
              setPassForm({ ...passForm, currentPassword: e.target.value })
            }
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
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
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={savingPass}
        className="bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
      >
        {savingPass ? "Actualizando..." : "Actualizar Contraseña"}
      </button>
    </form>
  );
}
