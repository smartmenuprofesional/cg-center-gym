import { useState, useEffect } from "react";
import { Download, X } from "lucide-react";

export default function InstallAppButton({
  className = "",
  logoUrl = "/logo-cg.png",
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(
    () => window.deferredInstallPrompt,
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const handleAvailable = () =>
      setDeferredPrompt(window.deferredInstallPrompt);
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      window.deferredInstallPrompt = e;
      setDeferredPrompt(e);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      window.deferredInstallPrompt = null;
    };

    window.addEventListener("pwa-install-available", handleAvailable);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("pwa-install-available", handleAvailable);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      window.deferredInstallPrompt = null;
    } else {
      setShowInstructions(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={`bg-lime-400/15 hover:bg-lime-400 border border-lime-400/40 text-lime-400 hover:text-zinc-950 text-xs font-bold px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition cursor-pointer ${className}`}
        title="Instalar aplicación en el celular"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Instalar App</span>
      </button>

      {showInstructions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 text-left"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-zinc-900 border border-zinc-800 p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoUrl || "/logo-cg.png"}
                  alt="CG Center Gym"
                  className="w-9 h-9 rounded-xl object-cover border border-lime-400/40"
                />
                <div>
                  <h3 className="font-black text-sm leading-tight">
                    Instalar CG Center Gym
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Acceso directo en tu celular · Av. Roca 523
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="text-zinc-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <li className="flex gap-2.5">
                  <span className="font-black text-lime-400">1.</span>
                  <span>
                    Asegurate de abrir esta web desde <strong>Safari</strong>.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-black text-lime-400">2.</span>
                  <span>
                    Tocá el botón <strong>Compartir</strong> (el cuadrado con la
                    flecha hacia arriba, abajo al centro).
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-black text-lime-400">3.</span>
                  <span>
                    Deslizá hacia abajo y elegí{" "}
                    <strong>"Agregar a inicio"</strong> →{" "}
                    <strong>Agregar</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <li className="flex gap-2.5">
                  <span className="font-black text-lime-400">1.</span>
                  <span>
                    Abrí esta página en <strong>Google Chrome</strong> (si la
                    abriste desde WhatsApp o Instagram, tocá{" "}
                    <strong>⋮ → Abrir en Chrome</strong>).
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-black text-lime-400">2.</span>
                  <span>
                    Tocá los <strong>tres puntitos (⋮)</strong> arriba a la
                    derecha.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-black text-lime-400">3.</span>
                  <span>
                    Elegí <strong>"Instalar aplicación"</strong> o{" "}
                    <strong>"Agregar a la pantalla principal"</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs transition cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
