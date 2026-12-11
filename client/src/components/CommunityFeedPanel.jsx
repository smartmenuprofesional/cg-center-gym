import { useState } from "react";
import {
  ThumbsUp,
  Image as ImageIcon,
  Send,
  Trash2,
  Sparkles,
  HeartHandshake,
  Eye,
} from "lucide-react";
import api from "../services/api";

const BADGE_ROL = {
  admin: {
    label: "Administración",
    style:
      "bg-gradient-to-r from-amber-500/20 to-orange-500/20 border-amber-400/40 text-amber-300",
    ring: "from-amber-400 to-orange-500",
  },
  trainer: {
    label: "Profesor",
    style:
      "bg-gradient-to-r from-sky-500/20 to-cyan-500/20 border-sky-400/40 text-sky-300",
    ring: "from-sky-400 to-cyan-500",
  },
  employee: {
    label: "Recepción",
    style:
      "bg-gradient-to-r from-violet-500/20 to-fuchsia-500/20 border-violet-400/40 text-violet-300",
    ring: "from-violet-400 to-fuchsia-500",
  },
  maintenance: {
    label: "Equipo Sala",
    style:
      "bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border-emerald-400/40 text-emerald-300",
    ring: "from-emerald-400 to-teal-500",
  },
  client: {
    label: "Socio CG",
    style:
      "bg-gradient-to-r from-lime-400/20 to-emerald-400/20 border-lime-400/40 text-lime-300",
    ring: "from-lime-400 to-emerald-400",
  },
};

export default function CommunityFeedPanel({
  user,
  posts = [],
  pointsForPost = 20,
  annualRankingStarted = true,
  canCreate = true,
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [posting, setPosting] = useState(false);

  const isAdmin = user?.role === "admin" || user?.role === "superadmin";
  const ptsActivos = Number(pointsForPost) || 0;
  const sumaPuntos =
    user?.role === "client" && annualRankingStarted && ptsActivos > 0;

  const handlePublicar = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    try {
      const fd = new FormData();
      fd.append("content", content.trim());
      if (imageFile) fd.append("imagen", imageFile);

      await api.post("/community/posts", fd);
      setContent("");
      setImageFile(null);
      notificar(
        sumaPuntos
          ? `¡Publicado en la comunidad! (+${ptsActivos} pts)`
          : "¡Publicado en el muro de comunidad!",
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo publicar");
    } finally {
      setPosting(false);
    }
  };

  const handleClap = async (postId) => {
    try {
      await api.put(`/community/posts/${postId}/clap`);
      onRefresh();
    } catch {
      notificar("No se pudo registrar el apoyo");
    }
  };

  const handleEliminarPost = async (postId) => {
    try {
      await api.delete(`/community/posts/${postId}`);
      notificar("Publicación eliminada");
      onRefresh();
    } catch {
      notificar("No se pudo eliminar la publicación");
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="rounded-3xl p-5 bg-gradient-to-r from-lime-400/15 via-emerald-500/10 to-zinc-900 border border-lime-400/30 flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-lime-400">
            <HeartHandshake className="w-4 h-4" /> Comunidad CG Center Gym
          </div>
          <p className="text-xs text-zinc-300">
            Compartí tus entrenamientos, avances y motivación con todo el
            gimnasio.
          </p>
        </div>
        <span className="text-xs font-bold bg-zinc-900/90 border border-zinc-800 px-3 py-1.5 rounded-2xl text-zinc-200 shrink-0">
          {posts.length} {posts.length === 1 ? "publicación" : "publicaciones"}
        </span>
      </div>

      {canCreate && (
        <form
          onSubmit={handlePublicar}
          className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-4 sm:p-5 space-y-3 shadow-lg"
        >
          <textarea
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              sumaPuntos
                ? `¿Qué entrenaste hoy, ${user.name}? Publicá y sumá +${ptsActivos} puntos...`
                : `Compartí un mensaje motivador o novedad con la comunidad, ${user?.name}...`
            }
            className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-2xl p-3.5 text-sm outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 hover:text-lime-400 bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl cursor-pointer transition">
              <ImageIcon className="w-4 h-4 text-lime-400" />
              <span className="truncate max-w-[180px]">
                {imageFile ? imageFile.name : "Agregar foto"}
              </span>
              <input
                type="file"
                accept="image/*,.heic,.heif"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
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
                  : sumaPuntos
                    ? `Publicar (+${ptsActivos} pts)`
                    : "Publicar"}
              </span>
            </button>
          </div>
        </form>
      )}

      {posts.length === 0 ? (
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-3xl p-8 text-center space-y-2">
          <Sparkles className="w-7 h-7 text-lime-400 mx-auto" />
          <div className="font-bold text-white text-sm">
            El muro está listo para estrenarse
          </div>
          <p className="text-xs text-zinc-400">
            Sé el primero en compartir un saludo o foto del entrenamiento de
            hoy.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((p) => {
            const rolInfo = BADGE_ROL[p.author?.role] || BADGE_ROL.client;
            const clapsList = Array.isArray(p.claps) ? p.claps : [];
            const yaApoye = clapsList.some(
              (id) => String(id?._id || id) === String(user?._id),
            );
            const puedeBorrar =
              isAdmin ||
              String(p.author?._id || p.author) === String(user?._id);

            return (
              <article
                key={p._id}
                className="bg-zinc-900/90 border border-zinc-800 hover:border-lime-400/40 rounded-3xl p-4 sm:p-5 space-y-3.5 transition shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-0.5 rounded-full bg-gradient-to-tr ${rolInfo.ring} shrink-0`}
                    >
                      <img
                        src={
                          p.author?.avatar?.url ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            p.author?.name || "CG",
                          )}&background=09090b&color=a3e635&bold=true`
                        }
                        alt={p.author?.name}
                        className="w-10 h-10 rounded-full object-cover bg-zinc-950"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm text-white truncate">
                          {p.author?.name || "Integrante CG"}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${rolInfo.style}`}
                        >
                          {rolInfo.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {new Date(p.createdAt).toLocaleTimeString("es-AR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        hs
                      </div>
                    </div>
                  </div>

                  {puedeBorrar && (
                    <button
                      type="button"
                      onClick={() => handleEliminarPost(p._id)}
                      className="p-2 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      title="Eliminar publicación"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm sm:text-[15px] text-zinc-100 leading-relaxed whitespace-pre-line">
                  {p.content}
                </p>

                {p.image?.url && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewImage?.({
                        url: p.image.url,
                        title: `Publicación de ${p.author?.name || "Comunidad CG"}`,
                      })
                    }
                    className="relative block w-full rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 cursor-pointer group"
                  >
                    <img
                      src={p.image.url}
                      alt="Publicación"
                      className="max-h-80 w-auto max-w-full object-contain mx-auto"
                    />
                    <span className="absolute bottom-2.5 right-2.5 bg-black/70 text-white text-[11px] font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1 opacity-85 group-hover:opacity-100">
                      <Eye className="w-3.5 h-3.5" /> Ampliar
                    </span>
                  </button>
                )}

                <div className="pt-1 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleClap(p._id)}
                    className={`inline-flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-2xl border transition cursor-pointer ${
                      yaApoye
                        ? "bg-lime-400/20 border-lime-400 text-lime-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-lime-400/50 hover:text-lime-300"
                    }`}
                  >
                    <ThumbsUp
                      className={`w-4 h-4 ${yaApoye ? "fill-current" : ""}`}
                    />
                    <span>
                      {yaApoye ? "¡Apoyado!" : "Apoyar"} ({clapsList.length})
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
