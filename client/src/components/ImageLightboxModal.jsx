import { useEffect } from "react";
import { X } from "lucide-react";

export default function ImageLightboxModal({ image, onClose }) {
  const imageUrl = typeof image === "string" ? image : image?.url;
  const imageTitle =
    typeof image === "object" && image?.title
      ? image.title
      : "Vista ampliada · CG Center Gym";

  useEffect(() => {
    if (!imageUrl) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-lg w-full bg-zinc-900 border border-zinc-700 rounded-3xl overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
          <span className="font-bold text-sm text-white truncate pr-2">
            {imageTitle}
          </span>
          <button
            type="button"
            aria-label="Cerrar imagen"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center text-zinc-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="bg-zinc-950 flex items-center justify-center p-2">
          <img
            src={imageUrl}
            alt={imageTitle}
            className="max-h-[75vh] w-auto object-contain rounded-xl"
          />
        </div>
      </div>
    </div>
  );
}
