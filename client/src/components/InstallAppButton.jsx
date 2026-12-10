import { useState, useEffect } from "react";

export default function InstallAppButton({ className = "" }) {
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
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-lime-400/40 bg-lime-400/10 text-lime-400 hover:bg-lime-400 hover:text-zinc-950 font-semibold text-sm transition cursor-pointer ${className}`}
      >
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
          />
        </svg>
        <span>Instalar App</span>
      </button>

      {showInstructions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo-cg.png"
                  alt="CG Center Gym"
                  className="w-9 h-9 rounded-lg object-cover"
                />
                <div>
                  <h3 className="font-bold text-base leading-tight">
                    Instalar CG Center Gym
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Acceso directo en tu celular
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-zinc-300">
                <li className="flex gap-2.5">
                  <span className="font-bold text-lime-400">1.</span>
                  <span>
                    Asegurate de abrir esta página desde <strong>Safari</strong>
                    .
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-bold text-lime-400">2.</span>
                  <span>
                    Tocá el botón <strong>Compartir</strong> (cuadrado con
                    flecha hacia arriba, abajo al centro).
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-bold text-lime-400">3.</span>
                  <span>
                    Deslizá y elegí <strong>"Agregar a inicio"</strong> →{" "}
                    <strong>Agregar</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-zinc-300">
                <li className="flex gap-2.5">
                  <span className="font-bold text-lime-400">1.</span>
                  <span>
                    Abrí esta web en <strong>Google Chrome</strong> (si abriste
                    el link desde WhatsApp o Instagram, tocá{" "}
                    <strong>⋮ → Abrir en Chrome</strong>).
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-bold text-lime-400">2.</span>
                  <span>
                    Tocá los <strong>tres puntitos (⋮)</strong> arriba a la
                    derecha.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-bold text-lime-400">3.</span>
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
              className="mt-5 w-full py-2.5 rounded-xl bg-lime-400 text-zinc-950 font-bold text-sm hover:bg-lime-300 transition"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
