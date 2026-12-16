import { useState } from "react";
import {
  ThumbsUp,
  ImagePlus,
  Send,
  Trash2,
  Clock,
  X,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import api from "../services/api";

const BADGE_ROL = {
  admin: {
    label: "CG Center Gym",
    cls: "bg-lime-400/20 text-lime-300 border border-lime-400/40",
  },
  superadmin: {
    label: "CG Center Gym",
    cls: "bg-lime-400/20 text-lime-300 border border-lime-400/40",
  },
  trainer: {
    label: "Profesor/a",
    cls: "bg-purple-500/20 text-purple-300 border border-purple-400/40",
  },
  employee: {
    label: "Recepción",
    cls: "bg-sky-500/20 text-sky-300 border border-sky-400/40",
  },
  maintenance: {
    label: "Mantenimiento",
    cls: "bg-amber-500/20 text-amber-300 border border-amber-400/40",
  },
  client: {
    label: "Socio/a",
    cls: "bg-zinc-800 text-zinc-300 border border-zinc-700",
  },
};

export default function CommunityFeedPanel({
  user,
  posts = [],
  communityAds = [],
  ads = [],
  siteConfig,
  pointsForPost = 20,
  annualRankingStarted = false,
  canCreate = true,
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [posting, setPosting] = useState(false);

  const anunciosActivos = (
    communityAds?.length
      ? communityAds
      : ads?.length
        ? ads
        : siteConfig?.communityAds || []
  )
    .filter((ad) => ad && ad.imageUrl)
    .slice(0, 4);

  const rankingActivo = Boolean(
    annualRankingStarted || siteConfig?.annualRankingStarted,
  );
  const puntosPublicar =
    pointsForPost ?? siteConfig?.pointsConfig?.communityPost ?? 20;

  const handleSeleccionarImagen = (file) => {
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const limpiarImagen = () => {
    setImageFile(null);
    setImagePreview("");
  };

  const handlePublicar = async (e) => {
    e.preventDefault();
    if (!content.trim() || posting) return;

    setPosting(true);
    try {
      const fd = new FormData();
      fd.append("content", content.trim());
      if (imageFile) {
        fd.append("imagen", imageFile);
      }

      await api.post("/community/posts", fd);
      setContent("");
      limpiarImagen();

      if (user?.role === "client" && rankingActivo && puntosPublicar > 0) {
        notificar?.(
          `¡Publicado en Comunidad CG Center! (+${puntosPublicar} pts)`,
        );
      } else {
        notificar?.("¡Publicado en Comunidad CG Center!");
      }
      onRefresh?.();
    } catch (err) {
      notificar?.(
        err.response?.data?.error || "No se pudo publicar en el muro",
      );
    } finally {
      setPosting(false);
    }
  };

  const handleClap = async (postId) => {
    try {
      await api.put(`/community/posts/${postId}/clap`);
      onRefresh?.();
    } catch {
      notificar?.("No se pudo registrar el apoyo");
    }
  };

  const handleEliminar = async (postId) => {
    try {
      await api.delete(`/community/posts/${postId}`);
      notificar?.("Publicación eliminada");
      onRefresh?.();
    } catch (err) {
      notificar?.(
        err.response?.data?.error || "No se pudo eliminar la publicación",
      );
    }
  };

  const tiempoRestante = (expiresAt) => {
    if (!expiresAt) return "24 hs";
    const diffMs = new Date(expiresAt).getTime() - Date.now();
    if (diffMs <= 0) return "Expirando";
    const mins = Math.round(diffMs / 60000);
    if (mins < 60) return `${mins} min`;
    return `${Math.max(1, Math.round(mins / 60))} hs`;
  };

  const esAdmin = ["admin", "superadmin"].includes(user?.role);

  return (
    <div className="space-y-5">
      {/* Encabezado del Muro */}
      <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-white text-base sm:text-lg flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-lime-400" />
            Comunidad CG Center Gym
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Compartí tu entrenamiento, logros y novedades del gym. Las
            publicaciones duran 24 hs.
          </p>
        </div>

        {user?.role === "client" && rankingActivo && puntosPublicar > 0 && (
          <span className="text-[11px] font-black bg-lime-400/15 border border-lime-400/40 text-lime-300 px-3 py-1.5 rounded-xl">
            +{puntosPublicar} pts por publicar
          </span>
        )}
      </div>

      {/* Formulario para crear publicación */}
      {canCreate && (
        <form
          onSubmit={handlePublicar}
          className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
        >
          <textarea
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              user?.role === "client"
                ? "Contá cómo estuvo tu entrenamiento hoy en CG Center Gym..."
                : "Escribí una novedad o mensaje motivador para la comunidad..."
            }
            className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl p-3 text-sm text-white outline-none resize-none"
          />

          {imagePreview && (
            <div className="relative inline-block">
              <img
                src={imagePreview}
                alt="Vista previa"
                className="max-h-48 rounded-xl border border-zinc-700 object-cover"
              />
              <button
                type="button"
                onClick={limpiarImagen}
                className="absolute top-1.5 right-1.5 bg-zinc-950/85 hover:bg-red-500 text-white p-1 rounded-full cursor-pointer"
                title="Quitar imagen"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold bg-zinc-950 border border-zinc-800 hover:border-lime-400 text-zinc-300 px-3.5 py-2 rounded-xl cursor-pointer transition">
              <ImagePlus className="w-4 h-4 text-lime-400" />
              <span>{imageFile ? imageFile.name : "Adjuntar foto"}</span>
              <input
                type="file"
                accept="image/*,.heic,.heif"
                className="hidden"
                onChange={(e) => handleSeleccionarImagen(e.target.files?.[0])}
              />
            </label>

            <button
              type="submit"
              disabled={posting || !content.trim()}
              className="bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-black text-xs px-5 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {posting
                  ? "Publicando..."
                  : user?.role === "client" &&
                      rankingActivo &&
                      puntosPublicar > 0
                    ? `Publicar (+${puntosPublicar} pts)`
                    : "Publicar"}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Bloque discreto de publicidad externa (hasta 4 espacios) */}
      {anunciosActivos.length > 0 && (
        <div className="bg-zinc-900/60 border border-zinc-800/90 rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500 font-bold px-1">
            <span>Espacio Publicitario · Patrocinado</span>
            <span>Anuncios</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {anunciosActivos.map((ad, idx) => (
              <div
                key={ad.slot || idx}
                onClick={() => {
                  if (ad.linkUrl) {
                    window.open(ad.linkUrl, "_blank", "noopener,noreferrer");
                  } else if (onPreviewImage) {
                    onPreviewImage(ad.imageUrl, "Anuncio Patrocinado");
                  }
                }}
                className="group relative rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 h-28 sm:h-32 cursor-pointer"
              >
                <img
                  src={ad.imageUrl}
                  alt={`Anuncio ${ad.slot || idx + 1}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <span className="absolute top-1.5 right-1.5 bg-black/75 text-[9px] font-bold text-zinc-300 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5">
                  Ad
                  {ad.linkUrl && <ExternalLink className="w-2.5 h-2.5" />}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Listado de publicaciones */}
      {posts.length === 0 ? (
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-8 text-center text-xs text-zinc-400">
          Todavía no hay publicaciones activas en las últimas 24 hs. ¡Sé el
          primero en compartir tu entrenamiento!
        </div>
      ) : (
        <div className="space-y-3.5">
          {posts.map((p) => {
            const autor = p.author || {};
            const autorNombre =
              autor.role === "admin" || autor.role === "superadmin"
                ? "CG Center Gym"
                : autor.name || "Integrante CG";
            const iniciales = autorNombre.slice(0, 2).toUpperCase();
            const badge = BADGE_ROL[autor.role] || BADGE_ROL.client;

            const clapsIds = Array.isArray(p.claps)
              ? p.claps.map((id) => String(id?._id || id))
              : [];
            const yaApoye = clapsIds.includes(String(user?._id));
            const puedeBorrar =
              esAdmin || String(autor._id || p.author) === String(user?._id);

            return (
              <div
                key={p._id}
                className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {autor.avatar?.url ? (
                      <img
                        src={autor.avatar.url}
                        alt={autorNombre}
                        className="w-9 h-9 rounded-full object-cover border border-lime-400/40"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-zinc-950 border border-zinc-700 flex items-center justify-center font-black text-xs text-lime-400">
                        {iniciales || "CG"}
                      </div>
                    )}

                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-white text-sm">
                          {autorNombre}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.cls}`}
                        >
                          {autor.positionTitle || badge.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>Expira en {tiempoRestante(p.expiresAt)}</span>
                      </div>
                    </div>
                  </div>

                  {puedeBorrar && (
                    <button
                      type="button"
                      onClick={() => handleEliminar(p._id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      title="Eliminar publicación"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-zinc-100 whitespace-pre-line">
                  {p.content}
                </p>

                {p.image?.url && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewImage?.(
                        p.image.url,
                        `Publicación de ${autorNombre}`,
                      )
                    }
                    className="block w-full text-left cursor-pointer"
                  >
                    <img
                      src={p.image.url}
                      alt="Foto de entrenamiento"
                      className="w-full max-h-80 object-cover rounded-xl border border-zinc-800 hover:border-lime-400/50 transition"
                    />
                  </button>
                )}

                <div className="pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleClap(p._id)}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-xl border transition cursor-pointer ${
                      yaApoye
                        ? "bg-lime-400/15 border-lime-400 text-lime-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-lime-400/50 hover:text-lime-400"
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>Motivar ({clapsIds.length})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
