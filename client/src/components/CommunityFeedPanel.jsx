import { useState } from "react";
import {
  ThumbsUp,
  Image as ImageIcon,
  Send,
  Trash2,
  Sparkles,
  HeartHandshake,
  Eye,
  Megaphone,
  MessageSquarePlus,
  ExternalLink,
  Upload,
  Check,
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

function normalizarUrl(url) {
  const limpio = (url || "").trim();
  if (!limpio) return "";
  if (/^https?:\/\//i.test(limpio)) return limpio;
  return `https://${limpio}`;
}

export default function CommunityFeedPanel({
  user,
  posts = [],
  siteConfig,
  ads = [],
  communityAds = [],
  pointsForPost = 20,
  canCreate = true,
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [composerMode, setComposerMode] = useState("post"); // "post" | "ads"
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [posting, setPosting] = useState(false);

  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [adLinks, setAdLinks] = useState({});

  const isAdmin = user?.role === "admin" || user?.role === "superadmin";

  const rawAds =
    communityAds.length > 0
      ? communityAds
      : ads.length > 0
        ? ads
        : siteConfig?.communityAds || [];

  const adsList = rawAds
    .filter((a) => a?.imageUrl)
    .sort((a, b) => a.slot - b.slot);

  const leftAds = adsList.filter((_, idx) => idx % 2 === 0);
  const rightAds = adsList.filter((_, idx) => idx % 2 === 1);

  const handleOpenAd = (ad) => {
    const destino = normalizarUrl(ad.linkUrl);
    if (destino) {
      window.open(destino, "_blank", "noopener,noreferrer");
    } else {
      onPreviewImage?.({
        url: ad.imageUrl,
        title: `Espacio Publicitario #${ad.slot}`,
      });
    }
  };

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
      notificar?.(
        user?.role === "client"
          ? `¡Publicado en la comunidad! (+${pointsForPost} pts)`
          : "¡Publicado en el muro de comunidad!",
      );
      onRefresh?.();
    } catch (err) {
      notificar?.(err.response?.data?.error || "No se pudo publicar");
    } finally {
      setPosting(false);
    }
  };

  const handleSubirAnuncio = async (slot, file) => {
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const fd = new FormData();
      fd.append("imagen", file);
      const actual = rawAds.find((a) => a.slot === slot);
      const linkVal = normalizarUrl(adLinks[slot] ?? actual?.linkUrl ?? "");
      if (linkVal) fd.append("linkUrl", linkVal);

      await api.post(`/ops/community-ads/${slot}`, fd);
      notificar?.(`¡Publicidad #${slot} publicada!`);
      onRefresh?.();
    } catch (err) {
      notificar?.(
        err.response?.data?.error || "No se pudo subir la publicidad",
      );
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleGuardarLink = async (slot) => {
    const actual = rawAds.find((a) => a.slot === slot);
    if (!actual?.imageUrl) {
      notificar?.("Primero subí la imagen de este espacio");
      return;
    }
    setUploadingSlot(slot);
    try {
      const linkVal = normalizarUrl(adLinks[slot] ?? actual.linkUrl ?? "");
      await api.patch(`/ops/community-ads/${slot}`, { linkUrl: linkVal });
      setAdLinks((prev) => ({ ...prev, [slot]: linkVal }));
      notificar?.(
        linkVal
          ? `¡Enlace guardado en Espacio #${slot}!`
          : `Enlace quitado de Espacio #${slot}`,
      );
      onRefresh?.();
    } catch (err) {
      notificar?.(err.response?.data?.error || "No se pudo guardar el enlace");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleQuitarAnuncio = async (slot) => {
    setUploadingSlot(slot);
    try {
      await api.delete(`/ops/community-ads/${slot}`);
      setAdLinks((prev) => {
        const copia = { ...prev };
        delete copia[slot];
        return copia;
      });
      notificar?.(`Espacio publicitario #${slot} liberado`);
      onRefresh?.();
    } catch {
      notificar?.("No se pudo quitar la publicidad");
    } finally {
      setUploadingSlot(null);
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

  const handleEliminarPost = async (postId) => {
    try {
      await api.delete(`/community/posts/${postId}`);
      notificar?.("Publicación eliminada");
      onRefresh?.();
    } catch {
      notificar?.("No se pudo eliminar la publicación");
    }
  };

  const renderSidebarAd = (ad) => {
    const hasLink = Boolean(normalizarUrl(ad.linkUrl));
    return (
      <div
        key={ad.slot}
        onClick={() => handleOpenAd(ad)}
        className="bg-zinc-900/85 border border-zinc-800 hover:border-amber-400/50 rounded-3xl p-3 space-y-2 cursor-pointer transition group shadow-md"
      >
        <div className="flex items-center justify-between text-[10px] text-zinc-400 px-1">
          <span className="uppercase tracking-wider font-semibold">
            Patrocinado
          </span>
          <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold">
            Ad
          </span>
        </div>

        <div className="relative rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800/80">
          <img
            src={ad.imageUrl}
            alt={`Publicidad ${ad.slot}`}
            className="w-full h-auto max-h-80 object-contain mx-auto"
          />
          <span className="absolute bottom-2 right-2 bg-black/75 text-white text-[10px] font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1 opacity-85 group-hover:opacity-100">
            {hasLink ? (
              <>
                <ExternalLink className="w-3 h-3 text-amber-300" /> Visitar
              </>
            ) : (
              <>
                <Eye className="w-3 h-3" /> Ampliar
              </>
            )}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className={
        adsList.length > 0
          ? "max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          : "max-w-2xl mx-auto"
      }
    >
      {/* LATERAL IZQUIERDO (solo PC cuando hay anuncios) */}
      {adsList.length > 0 && (
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          {leftAds.map(renderSidebarAd)}
        </aside>
      )}

      {/* COLUMNA CENTRAL: MURO DE COMUNIDAD */}
      <div
        className={
          adsList.length > 0
            ? "lg:col-span-6 max-w-2xl mx-auto w-full space-y-5 min-w-0"
            : "w-full space-y-5 min-w-0"
        }
      >
        {/* Encabezado Comunidad */}
        <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-lime-400/15 via-emerald-500/10 to-zinc-900 border border-lime-400/30 flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-lime-400">
              <HeartHandshake className="w-4 h-4 shrink-0" /> Comunidad CG
              Center Gym
            </div>
            <p className="text-xs text-zinc-300">
              Compartí tus entrenamientos, avances y motivación con todo el
              gimnasio.
            </p>
          </div>
          <span className="text-xs font-bold bg-zinc-900/90 border border-zinc-800 px-3 py-1.5 rounded-2xl text-zinc-200 shrink-0">
            {posts.length}{" "}
            {posts.length === 1 ? "publicación" : "publicaciones"}
          </span>
        </div>

        {/* Selector separado para Admin + Formularios */}
        {canCreate && (
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-4 sm:p-5 space-y-4 shadow-lg">
            {isAdmin && (
              <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-950 border border-zinc-800 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setComposerMode("post")}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    composerMode === "post"
                      ? "bg-lime-400 text-zinc-950 shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Publicación Normal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setComposerMode("ads")}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    composerMode === "ads"
                      ? "bg-amber-400 text-zinc-950 shadow"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Publicidad ({adsList.length}/4)
                  </span>
                </button>
              </div>
            )}

            {composerMode === "ads" && isAdmin ? (
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-black text-amber-300 uppercase tracking-wide">
                    Espacios Publicitarios Externos (1 a 4 flyers)
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Pegá el link opcional y apretá{" "}
                    <strong className="text-zinc-200">Enter</strong> o el botón{" "}
                    <strong className="text-zinc-200">OK</strong> para
                    activarlo.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[1, 2, 3, 4].map((slot) => {
                    const actual = rawAds.find((a) => a.slot === slot);
                    const isBusy = uploadingSlot === slot;
                    const valorInput = adLinks[slot] ?? actual?.linkUrl ?? "";

                    return (
                      <div
                        key={slot}
                        className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 space-y-2.5 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-black text-zinc-200">
                            Espacio #{slot}
                          </span>
                          {actual?.imageUrl && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuitarAnuncio(slot)}
                              className="text-red-400 hover:underline text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Quitar
                            </button>
                          )}
                        </div>

                        {actual?.imageUrl ? (
                          <img
                            src={actual.imageUrl}
                            alt={`Publicidad ${slot}`}
                            className="w-full h-32 object-contain bg-zinc-900 rounded-xl border border-zinc-800"
                          />
                        ) : (
                          <div className="w-full h-32 rounded-xl border border-dashed border-zinc-800 flex items-center justify-center text-zinc-500 text-[11px]">
                            Espacio libre
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            placeholder="Link (ej: www.instagram.com/...)"
                            value={valorInput}
                            onChange={(e) =>
                              setAdLinks((prev) => ({
                                ...prev,
                                [slot]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleGuardarLink(slot);
                              }
                            }}
                            className="w-full min-w-0 bg-zinc-900 border border-zinc-800 focus:border-amber-400 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none"
                          />
                          {actual?.imageUrl && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleGuardarLink(slot)}
                              title="Guardar enlace"
                              className="bg-zinc-800 hover:bg-amber-400 hover:text-zinc-950 text-amber-300 font-bold px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer transition disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" /> OK
                            </button>
                          )}
                        </div>

                        <label className="w-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-bold py-2 px-3 rounded-xl text-center cursor-pointer inline-flex items-center justify-center gap-1.5 transition">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {isBusy
                              ? "Guardando..."
                              : actual?.imageUrl
                                ? "Cambiar Flyer"
                                : "Subir Flyer"}
                          </span>
                          <input
                            type="file"
                            accept="image/*,.heic,.heif"
                            disabled={isBusy}
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleSubirAnuncio(slot, f);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <form onSubmit={handlePublicar} className="space-y-3">
                <textarea
                  rows={2}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={
                    user?.role === "client"
                      ? `¿Qué entrenaste hoy, ${user.name}? Publicá y sumá +${pointsForPost} puntos...`
                      : `Compartí un mensaje motivador o novedad con la comunidad, ${user?.name}...`
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-2xl p-3.5 text-sm outline-none resize-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 hover:text-lime-400 bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl cursor-pointer transition">
                    <ImageIcon className="w-4 h-4 text-lime-400 shrink-0" />
                    <span className="truncate max-w-[160px] sm:max-w-[200px]">
                      {imageFile ? imageFile.name : "Agregar foto"}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.heic,.heif"
                      className="hidden"
                      onChange={(e) =>
                        setImageFile(e.target.files?.[0] || null)
                      }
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
                        : user?.role === "client"
                          ? `Publicar (+${pointsForPost} pts)`
                          : "Publicar"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* BLOQUE PUBLICITARIO ADAPTABLE PARA IPHONE, ANDROID Y TABLET */}
        {adsList.length > 0 && (
          <section className="lg:hidden bg-zinc-900/80 border border-zinc-800 rounded-3xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] text-zinc-400 px-1">
              <span className="font-semibold uppercase tracking-wider">
                Espacio Publicitario · Patrocinado
              </span>
              <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold">
                Ad
              </span>
            </div>

            <div
              className={`grid gap-2.5 ${
                adsList.length === 1 ? "grid-cols-1" : "grid-cols-2"
              }`}
            >
              {adsList.map((ad, idx) => {
                const hasLink = Boolean(normalizarUrl(ad.linkUrl));
                const spanFull =
                  adsList.length === 1 || (adsList.length === 3 && idx === 2);

                return (
                  <div
                    key={ad.slot}
                    onClick={() => handleOpenAd(ad)}
                    className={`relative group rounded-2xl overflow-hidden border border-zinc-800 hover:border-amber-400/50 bg-zinc-950 cursor-pointer transition ${
                      spanFull ? "col-span-full" : ""
                    }`}
                  >
                    <img
                      src={ad.imageUrl}
                      alt={`Anuncio ${ad.slot}`}
                      className={`w-full mx-auto ${
                        spanFull
                          ? "max-h-64 object-contain"
                          : "h-40 sm:h-48 object-contain"
                      }`}
                    />
                    <span className="absolute bottom-1.5 right-1.5 bg-black/75 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      {hasLink ? (
                        <>
                          <ExternalLink className="w-3 h-3 text-amber-300" />{" "}
                          Visitar
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" /> Ampliar
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Muro Normal de la Comunidad */}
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
                        className="p-2 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                        title="Eliminar publicación"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm sm:text-[15px] text-zinc-100 leading-relaxed whitespace-pre-line break-words">
                    {p.content}
                  </p>

                  {p.image?.url && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewImage?.({
                          url: p.image.url,
                          title: `Publicación de ${p.author?.name || "Comunidad"}`,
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

      {/* LATERAL DERECHO (solo PC cuando hay anuncios) */}
      {adsList.length > 0 && (
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          {rightAds.map(renderSidebarAd)}
        </aside>
      )}
    </div>
  );
}
