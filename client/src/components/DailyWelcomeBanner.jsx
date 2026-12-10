import { useState, useEffect } from "react";
import { Sparkles, CheckCircle2 } from "lucide-react";

const FRASES_STAFF = [
  "¡Gran jornada de trabajo! Tu energía hace la diferencia en CG Center Gym.",
  "¡Bienvenido/a a tu turno! Todo listo para brindar la mejor atención en sala.",
  "¡A dar lo mejor hoy! Cada socio que entra se lleva la energía del equipo CG.",
];

const FRASES_SOCIO = [
  "¡Qué bueno verte entrenar hoy! Cada serie suma para tu mejor versión.",
  "¡Bienvenido/a a CG Center Gym! Hoy es un gran día para superarte.",
  "¡A entrenar con todo! Recordá registrar tu rutina y sumar puntos.",
];

export default function DailyWelcomeBanner({ user }) {
  const [visible, setVisible] = useState(false);
  const [frase, setFrase] = useState("");

  useEffect(() => {
    if (!user?._id) return;
    const hoyKey = `cg_welcome_${user._id}_${new Date().toISOString().slice(0, 10)}`;
    if (localStorage.getItem(hoyKey)) return;

    const lista = user.role === "client" ? FRASES_SOCIO : FRASES_STAFF;
    const elegida = lista[Math.floor(Math.random() * lista.length)];
    setFrase(elegida);
    setVisible(true);
    localStorage.setItem(hoyKey, "1");
  }, [user?._id, user?.role]);

  if (!visible || !user) return null;

  return (
    <div
      onClick={() => setVisible(false)}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-900 border-2 border-lime-400/60 rounded-3xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl"
      >
        <div className="w-12 h-12 rounded-2xl bg-lime-400/15 border border-lime-400/40 text-lime-400 flex items-center justify-center mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>

        <div className="space-y-1">
          <div className="text-[11px] font-black uppercase tracking-wider text-lime-400">
            CG Center Gym
          </div>
          <h3 className="text-xl font-black text-white">¡Hola, {user.name}!</h3>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed">{frase}</p>

        <button
          type="button"
          onClick={() => setVisible(false)}
          className="w-full bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-sm py-3 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" /> ¡Vamos!
        </button>
      </div>
    </div>
  );
}
