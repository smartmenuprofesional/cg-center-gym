import { useState, useEffect } from "react";
import {
  Shield,
  Palette,
  Eye,
  KeyRound,
  Upload,
  Trash2,
  Plus,
  Save,
  MessageCircle,
  Image as ImageIcon,
  RotateCcw,
  History,
  ChevronDown,
  ChevronUp,
  Dumbbell,
} from "lucide-react";
import ConfirmModal from "../components/ConfirmModal";
import MachinesManagerPanel from "../components/MachinesManagerPanel";
import api from "../services/api";

export default function SuperAdminView({
  siteConfig,
  machines = [],
  staffUsers = [],
  auditData = { allChats: [], allPosts: [], rankingBackups: [] },
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const [tab, setTab] = useState("auditoria");
  const [expandedBackupId, setExpandedBackupId] = useState("");
  const [restoringId, setRestoringId] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(null);

  // Branding, textos públicos, horarios y planes
  const [branding, setBranding] = useState({
    themeColor: "lime",
    heroTitle: "",
    heroSubtitle: "",
    address: "",
    hoursWeekdays: "",
    hoursSaturday: "",
    plans: [],
  });

  // Galería carrusel
  const [galleryFile, setGalleryFile] = useState(null);
  const [galleryCaption, setGalleryCaption] = useState("");
  const [logoFile, setLogoFile] = useState(null);

  // Recuperación de cuenta Admin
  const [adminRecover, setAdminRecover] = useState({
    name: "",
    email: "",
    newPassword: "",
  });

  useEffect(() => {
    if (siteConfig) {
      setBranding({
        themeColor: siteConfig.themeColor || "lime",
        heroTitle: siteConfig.heroTitle || "",
        heroSubtitle: siteConfig.heroSubtitle || "",
        address: siteConfig.address || "",
        hoursWeekdays: siteConfig.hoursWeekdays || "06:00 a 00:00 hs",
        hoursSaturday: siteConfig.hoursSaturday || "09:00 a 21:00 hs",
        plans: siteConfig.plans || [],
      });
    }
    const adminUser = staffUsers.find((u) => u.role === "admin");
    if (adminUser) {
      setAdminRecover((prev) => ({
        ...prev,
        name: adminUser.name || "",
        email: adminUser.email || "",
      }));
    }
  }, [siteConfig, staffUsers]);

  const backups =
    Array.isArray(auditData?.rankingBackups) &&
    auditData.rankingBackups.length > 0
      ? auditData.rankingBackups
      : siteConfig?.rankingBackups || [];
  const backupsOrdenados = [...backups].sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  );

  const handleRestaurarBackup = async (backup) => {
    setConfirmRestore(null);
    setRestoringId(backup._id);
    try {
      const { data } = await api.post(
        `/ops/super/ranking-backups/${backup._id}/restore`,
      );
      notificar(
        `¡Ranking restaurado con éxito para ${data.restoredCount || 0} socios!`,
      );
      onRefresh();
    } catch (err) {
      notificar(
        err.response?.data?.error || "No se pudo restaurar el respaldo.",
      );
    } finally {
      setRestoringId("");
    }
  };

  const handleUpdatePlan = (idx, field, value) => {
    const copia = [...(branding.plans || [])];
    copia[idx] = { ...copia[idx], [field]: value };
    setBranding({ ...branding, plans: copia });
  };

  const handleGuardarBranding = async (e) => {
    e.preventDefault();
    try {
      await api.put("/catalog/public", branding);
      notificar("Apariencia pública y planes actualizados");
      onRefresh();
    } catch {
      notificar("Error al guardar branding");
    }
  };

  const handleSubirLogo = async (e) => {
    e.preventDefault();
    if (!logoFile) return;
    try {
      const fd = new FormData();
      fd.append("slot", "logoUrl");
      fd.append("imagen", logoFile);
      await api.post("/ops/super/upload-site-asset", fd);
      setLogoFile(null);
      notificar("Logo principal actualizado");
      onRefresh();
    } catch {
      notificar("No se pudo subir el logo");
    }
  };

  const handleAgregarFotoCarrusel = async (e) => {
    e.preventDefault();
    if (!galleryFile) return;
    try {
      const fd = new FormData();
      fd.append("imagen", galleryFile);
      fd.append("caption", galleryCaption);
      await api.post("/ops/super/gallery", fd);
      setGalleryFile(null);
      setGalleryCaption("");
      notificar("Foto agregada al carrusel");
      onRefresh();
    } catch {
      notificar("Error al subir foto al carrusel");
    }
  };

  const handleEliminarFotoCarrusel = async (photoId) => {
    try {
      await api.delete(`/ops/super/gallery/${photoId}`);
      notificar("Foto eliminada del carrusel");
      onRefresh();
    } catch {
      notificar("Error al eliminar foto");
    }
  };

  const handleRecuperarAdmin = async (e) => {
    e.preventDefault();
    try {
      await api.post("/ops/super/recover-admin", adminRecover);
      setAdminRecover((prev) => ({ ...prev, newPassword: "" }));
      notificar("Credenciales de Administración actualizadas");
      onRefresh();
    } catch {
      notificar("No se pudo actualizar Administración");
    }
  };

  return (
    <div className="space-y-6">
      <ConfirmModal
        open={Boolean(confirmRestore)}
        title="Restaurar respaldo de Ranking"
        message={
          confirmRestore
            ? `¿Querés restaurar los puntos de ${confirmRestore.entries?.length || 0} socios tal como estaban el ${new Date(confirmRestore.createdAt).toLocaleString("es-AR")}? Esto reemplazará los puntajes actuales.`
            : ""
        }
        confirmText="Sí, Restaurar Puntos"
        variant="primary"
        onConfirm={() => handleRestaurarBackup(confirmRestore)}
        onCancel={() => setConfirmRestore(null)}
      />

      <div className="bg-zinc-900/90 border border-sky-400/30 rounded-3xl p-5">
        <div className="text-xs font-bold uppercase text-sky-400 flex items-center gap-1.5">
          <Shield className="w-4 h-4" /> Consola Master · Soporte Técnico
        </div>
        <h2 className="text-xl font-black text-white mt-0.5">
          Auditoría Completa, Respaldos y Branding
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-zinc-900/75 p-1.5 rounded-2xl border border-zinc-800">
        {[
          { id: "auditoria", label: "Auditoría Chats & Muro", icon: Eye },
          {
            id: "respaldos",
            label: `Respaldos Ranking (${backupsOrdenados.length})`,
            icon: History,
          },
          {
            id: "maquinas",
            label: `Máquinas (${machines.length})`,
            icon: Dumbbell,
          },
          { id: "branding", label: "Branding & Carrusel", icon: Palette },
          { id: "recuperacion", label: "Acceso Admin", icon: KeyRound },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? "bg-sky-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "maquinas" && (
        <MachinesManagerPanel
          machines={machines}
          onRefresh={onRefresh}
          onPreviewImage={onPreviewImage}
          notificar={notificar}
          accent="sky"
        />
      )}

      {/* =========================================================
          PESTAÑA 1: AUDITORÍA COMPLETA (CHATS VACIADOS + MURO)
         ========================================================= */}
      {tab === "auditoria" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-sky-400" /> Historial
              Completo de Chats 1 a 1 ({auditData.allChats?.length || 0})
            </h3>
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {(auditData.allChats || []).map((m) => (
                <div
                  key={m._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-sky-400">
                      {m.sender?.name} →{" "}
                      {(m.recipients || []).map((r) => r.name).join(", ")}
                    </span>
                    <span className="text-zinc-500">
                      {new Date(m.createdAt).toLocaleString("es-AR")}
                    </span>
                  </div>
                  {m.clearedByAdmin && (
                    <span className="inline-block text-[10px] bg-red-500/15 text-red-300 px-2 py-0.5 rounded-full">
                      Vaciado / Pop-up cerrado
                    </span>
                  )}
                  {m.body && <p className="text-zinc-200">{m.body}</p>}
                  {m.image?.url && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewImage?.({
                          url: m.image.url,
                          title: `Adjunto de ${m.sender?.name}`,
                        })
                      }
                      className="block rounded-lg overflow-hidden border border-zinc-700 cursor-pointer"
                    >
                      <img
                        src={m.image.url}
                        alt="Adjunto"
                        className="max-h-36 object-cover"
                      />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-lime-400" /> Historial Completo
              del Muro ({auditData.allPosts?.length || 0})
            </h3>
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {(auditData.allPosts || []).map((p) => (
                <div
                  key={p._id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-lime-400">
                      {p.author?.name}
                    </span>
                    <span className="text-zinc-500">
                      {new Date(p.createdAt).toLocaleString("es-AR")}
                    </span>
                  </div>
                  <p className="text-zinc-200">{p.content}</p>
                  {p.image?.url && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewImage?.({
                          url: p.image.url,
                          title: `Publicación de ${p.author?.name}`,
                        })
                      }
                      className="block rounded-lg overflow-hidden border border-zinc-700 cursor-pointer"
                    >
                      <img
                        src={p.image.url}
                        alt="Post"
                        className="max-h-36 object-cover"
                      />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 2: RESPALDOS DE RANKING ANUAL Y RESTAURACIÓN
         ========================================================= */}
      {tab === "respaldos" && (
        <div className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <History className="w-4 h-4 text-amber-400" /> Copias de Seguridad
              del Ranking Anual
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Cada vez que Administración inicia o resetea a 0 la tabla anual,
              se guarda una foto exacta de todos los puntos acá para poder
              recuperarlos ante cualquier error.
            </p>
          </div>

          {backupsOrdenados.length === 0 ? (
            <div className="text-xs text-zinc-500 py-8 text-center bg-zinc-950 border border-zinc-800 rounded-2xl">
              Todavía no se registró ningún reseteo ni respaldo del ranking.
            </div>
          ) : (
            <div className="space-y-3">
              {backupsOrdenados.map((bk) => {
                const abierto = expandedBackupId === bk._id;
                const sociosConPuntos = (bk.entries || []).filter(
                  (e) => (e.annual || 0) > 0 || (e.redeemable || 0) > 0,
                );

                return (
                  <div
                    key={bk._id}
                    className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 text-xs">
                        <div className="font-black text-white text-sm">
                          {bk.reason || "Respaldo de Ranking"}
                        </div>
                        <div className="text-zinc-400">
                          Fecha:{" "}
                          <strong className="text-zinc-200">
                            {new Date(bk.createdAt).toLocaleString("es-AR")}
                          </strong>{" "}
                          · Ejecutado por:{" "}
                          <strong className="text-sky-400">
                            {bk.triggeredBy || "Administración"}
                          </strong>{" "}
                          · {bk.entries?.length || 0} socios (
                          {sociosConPuntos.length} con puntos)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBackupId(abierto ? "" : bk._id)
                          }
                          className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1 cursor-pointer"
                        >
                          {abierto ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" /> Ocultar
                              listado
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" /> Ver
                              listado
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={restoringId === bk._id}
                          onClick={() => setConfirmRestore(bk)}
                          className="bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-black px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {restoringId === bk._id
                            ? "Restaurando..."
                            : "Restaurar este Ranking"}
                        </button>
                      </div>
                    </div>

                    {abierto && (
                      <div className="border-t border-zinc-800 pt-3 max-h-72 overflow-y-auto divide-y divide-zinc-900 text-xs">
                        {(bk.entries || []).map((entry, idx) => (
                          <div
                            key={`${bk._id}-${idx}`}
                            className="py-2 flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="text-zinc-500 font-bold mr-2">
                                #{idx + 1}
                              </span>
                              <span className="font-bold text-white">
                                {entry.name}
                              </span>
                              {entry.dni && (
                                <span className="text-zinc-500 ml-2">
                                  DNI: {entry.dni}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-lime-400 font-black">
                                Anual: {entry.annual || 0} pts
                              </span>
                              <span className="text-sky-400 font-bold">
                                Canje: {entry.redeemable || 0} pts
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          PESTAÑA 3: BRANDING Y CARRUSEL DE PORTADA
         ========================================================= */}
      {tab === "branding" && (
        <div className="space-y-5">
          <form
            onSubmit={handleGuardarBranding}
            className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-bold text-white text-sm">
              Color Principal, Textos y Horarios de Portada
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Color del Sitio
                </label>
                <select
                  value={branding.themeColor}
                  onChange={(e) =>
                    setBranding({ ...branding, themeColor: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                >
                  <option value="lime">Verde Lima (CG Clásico)</option>
                  <option value="sky">Azul Cielo</option>
                  <option value="amber">Dorado / Ámbar</option>
                  <option value="emerald">Verde Esmeralda</option>
                  <option value="rose">Rojo / Coral</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={branding.address}
                  onChange={(e) =>
                    setBranding({ ...branding, address: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Horario Lunes a Viernes
                </label>
                <input
                  type="text"
                  value={branding.hoursWeekdays}
                  onChange={(e) =>
                    setBranding({ ...branding, hoursWeekdays: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Horario Sábados
                </label>
                <input
                  type="text"
                  value={branding.hoursSaturday}
                  onChange={(e) =>
                    setBranding({ ...branding, hoursSaturday: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">
                  Título Hero
                </label>
                <input
                  type="text"
                  value={branding.heroTitle}
                  onChange={(e) =>
                    setBranding({ ...branding, heroTitle: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">
                  Subtítulo Hero
                </label>
                <textarea
                  rows={2}
                  value={branding.heroSubtitle}
                  onChange={(e) =>
                    setBranding({ ...branding, heroSubtitle: e.target.value })
                  }
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs outline-none resize-none"
                />
              </div>
            </div>

            {(branding.plans || []).length > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-800">
                <div className="text-xs font-bold text-white">
                  Planes y Aranceles del Inicio
                </div>
                {branding.plans.map((p, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-zinc-950 p-2.5 rounded-xl border border-zinc-800"
                  >
                    <input
                      type="text"
                      value={p.name || ""}
                      onChange={(e) =>
                        handleUpdatePlan(idx, "name", e.target.value)
                      }
                      className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={p.price || ""}
                      onChange={(e) =>
                        handleUpdatePlan(idx, "price", e.target.value)
                      }
                      className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-lime-400 outline-none"
                    />
                    <input
                      type="text"
                      value={p.detail || p.subtitle || ""}
                      onChange={(e) =>
                        handleUpdatePlan(idx, "detail", e.target.value)
                      }
                      className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs outline-none"
                    />
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              className="bg-sky-400 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Guardar Textos, Color y Planes
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={handleSubirLogo}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-bold text-white text-sm">
                Cambiar Logo Principal
              </h3>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                className="text-xs text-zinc-300"
              />
              <button
                type="submit"
                className="bg-sky-400 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Subir Logo
              </button>
            </form>

            <form
              onSubmit={handleAgregarFotoCarrusel}
              className="bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-bold text-white text-sm">
                Agregar Foto al Carrusel de Portada
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setGalleryFile(e.target.files?.[0] || null)}
                  className="text-xs text-zinc-300"
                />
                <input
                  type="text"
                  placeholder="Descripción breve (opcional)"
                  value={galleryCaption}
                  onChange={(e) => setGalleryCaption(e.target.value)}
                  className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs outline-none"
                />
              </div>
              <button
                type="submit"
                className="bg-sky-400 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar al Carrusel
              </button>
            </form>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(siteConfig?.heroGallery || []).map((foto) => (
              <div
                key={foto._id}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden"
              >
                <img
                  src={foto.url}
                  alt={foto.caption}
                  className="w-full h-32 object-cover"
                />
                <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-zinc-300">
                    {foto.caption || "Foto"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleEliminarFotoCarrusel(foto._id)}
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================
          PESTAÑA 4: RECUPERACIÓN DE CUENTA ADMIN
         ========================================================= */}
      {tab === "recuperacion" && (
        <form
          onSubmit={handleRecuperarAdmin}
          className="max-w-lg bg-zinc-900/85 border border-zinc-800 rounded-2xl p-5 space-y-3"
        >
          <h3 className="font-bold text-white text-base">
            Recuperar o Actualizar Cuenta de Administración
          </h3>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Nombre</label>
            <input
              type="text"
              value={adminRecover.name}
              onChange={(e) =>
                setAdminRecover({ ...adminRecover, name: e.target.value })
              }
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Correo de acceso
            </label>
            <input
              type="email"
              value={adminRecover.email}
              onChange={(e) =>
                setAdminRecover({ ...adminRecover, email: e.target.value })
              }
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Nueva Contraseña (opcional, mín. 6 caracteres)
            </label>
            <input
              type="password"
              placeholder="Dejar vacío para mantener la actual"
              value={adminRecover.newPassword}
              onChange={(e) =>
                setAdminRecover({
                  ...adminRecover,
                  newPassword: e.target.value,
                })
              }
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none"
            />
          </div>
          <button
            type="submit"
            className="bg-sky-400 hover:bg-sky-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
          >
            Guardar Datos de Administración
          </button>
        </form>
      )}
    </div>
  );
}
