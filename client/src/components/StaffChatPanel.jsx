import { useState, useEffect, useRef } from "react";
import {
  Send,
  Trash2,
  Eraser,
  MessageCircle,
  Image as ImageIcon,
  BellRing,
  X,
  CheckCircle2,
} from "lucide-react";
import ConfirmModal from "./ConfirmModal";
import api from "../services/api";

const ETIQUETA_ROL = {
  admin: "Administración",
  employee: "Recepción",
  trainer: "Profesor",
  maintenance: "Mantenimiento",
};

export default function StaffChatPanel({
  user,
  staffList = [],
  messages = [],
  onRefresh,
  onPreviewImage,
  notificar,
}) {
  const isAdmin = user.role === "admin" || user.role === "superadmin";
  const [selectedPeerId, setSelectedPeerId] = useState("");
  const [body, setBody] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [isPopup, setIsPopup] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const messagesEndRef = useRef(null);

  const contactos = staffList.filter(
    (u) => u._id !== user._id && !["client", "superadmin"].includes(u.role),
  );

  useEffect(() => {
    if (!selectedPeerId && contactos.length > 0) {
      const adminUser = contactos.find((c) => c.role === "admin");
      setSelectedPeerId(adminUser ? adminUser._id : contactos[0]._id);
    }
  }, [contactos.length, selectedPeerId]);

  const contactoActivo = contactos.find((c) => c._id === selectedPeerId);

  const popupPendiente = !isAdmin
    ? messages.find(
        (m) =>
          m.isPopup &&
          !m.popupDismissed &&
          (m.recipients || []).some((r) => (r._id || r) === user._id),
      )
    : null;

  const conversacionActual = messages.filter((m) => {
    if (!selectedPeerId) return false;
    const senderId = m.sender?._id || m.sender;
    const recipientIds = (m.recipients || []).map((r) => r._id || r);
    const esDeYoParaEl =
      senderId === user._id && recipientIds.includes(selectedPeerId);
    const esDeElParaYo =
      senderId === selectedPeerId && recipientIds.includes(user._id);
    return esDeYoParaEl || esDeElParaYo;
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversacionActual.length, selectedPeerId]);

  const handleEnviar = async (e) => {
    e.preventDefault();
    if (!selectedPeerId) return;
    if (!body.trim() && !imageFile) return;

    setSending(true);
    try {
      const fd = new FormData();
      fd.append("recipientId", selectedPeerId);
      fd.append("body", body.trim());
      if (isAdmin && isPopup) {
        fd.append("isPopup", "true");
      }
      if (imageFile) {
        fd.append("imagen", imageFile);
      }

      await api.post("/ops/staff-chat", fd);
      setBody("");
      setImageFile(null);
      setIsPopup(false);
      notificar(
        isAdmin && isPopup ? "Aviso urgente enviado" : "Mensaje enviado",
      );
      onRefresh();
    } catch (err) {
      notificar(err.response?.data?.error || "No se pudo enviar el mensaje");
    } finally {
      setSending(false);
    }
  };

  const ejecutarBorradoChat = async () => {
    if (!contactoActivo || !confirmModal) return;
    const modo = confirmModal.mode;
    setConfirmModal(null);

    try {
      if (modo === "admin") {
        await api.post(`/ops/staff-chat/clear/${contactoActivo._id}`);
        notificar(`Chat con ${contactoActivo.name} vaciado a 0`);
      } else {
        await api.post(`/ops/staff-chat/clear-mine/${contactoActivo._id}`);
        notificar("Tu vista del chat quedó limpia");
      }
      onRefresh();
    } catch {
      notificar("No se pudo limpiar la conversación");
    }
  };

  const handleCerrarPopup = async (msgId) => {
    try {
      await api.post(`/ops/staff-chat/${msgId}/dismiss-popup`);
      onRefresh();
    } catch {
      notificar("Error al cerrar el aviso");
    }
  };

  return (
    <>
      <ConfirmModal
        open={Boolean(confirmModal)}
        title={
          confirmModal?.mode === "admin"
            ? "Vaciar chat a 0 para ambos"
            : "Limpiar mi pantalla de chat"
        }
        message={
          confirmModal?.mode === "admin"
            ? `¿Querés vaciar toda la conversación con ${contactoActivo?.name}? Se eliminará tanto para vos como para ${contactoActivo?.name}.`
            : `¿Querés dejar en blanco tu vista del chat con ${
                contactoActivo?.role === "admin"
                  ? "Administración"
                  : contactoActivo?.name
              }? A la otra persona no se le borrarán sus mensajes.`
        }
        confirmText={
          confirmModal?.mode === "admin" ? "Vaciar a 0" : "Limpiar mi chat"
        }
        variant={confirmModal?.mode === "admin" ? "danger" : "primary"}
        onConfirm={ejecutarBorradoChat}
        onCancel={() => setConfirmModal(null)}
      />

      {popupPendiente && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border-2 border-amber-400 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-400">
              <BellRing className="w-6 h-6 animate-bounce shrink-0" />
              <div className="text-xs font-black uppercase tracking-wider">
                Aviso Urgente de Administración
              </div>
            </div>

            {popupPendiente.body && (
              <p className="text-base font-semibold text-white bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
                {popupPendiente.body}
              </p>
            )}

            {popupPendiente.image?.url && (
              <img
                src={popupPendiente.image.url}
                alt="Adjunto"
                className="w-full max-h-72 object-contain rounded-xl border border-zinc-800 bg-zinc-950"
              />
            )}

            <button
              type="button"
              onClick={() => handleCerrarPopup(popupPendiente._id)}
              className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-sm py-3 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Entendido
            </button>
          </div>
        </div>
      )}

      <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-lime-400" />
              Chat Interno Privado · CG Center Gym
            </h3>
            <p className="text-xs text-zinc-400">
              Comunicación directa 1 a 1 entre el equipo de trabajo.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-zinc-800 bg-zinc-950/60 p-3 space-y-1.5">
            <div className="text-[11px] font-bold uppercase text-zinc-500 px-2 pb-1">
              Equipo CG Center ({contactos.length})
            </div>

            {contactos.map((emp) => {
              const activo = emp._id === selectedPeerId;
              return (
                <button
                  key={emp._id}
                  type="button"
                  onClick={() => setSelectedPeerId(emp._id)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition cursor-pointer ${
                    activo
                      ? "bg-lime-400 text-zinc-950 font-bold"
                      : "hover:bg-zinc-900 text-zinc-200"
                  }`}
                >
                  <img
                    src={
                      emp.avatar?.url ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        emp.name,
                      )}&background=${activo ? "09090b" : "27272a"}&color=${
                        activo ? "a3e635" : "e4e4e7"
                      }&bold=true`
                    }
                    alt={emp.name}
                    className="w-9 h-9 rounded-full object-cover shrink-0 border border-zinc-700"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">
                      {emp.role === "admin"
                        ? "CG Center Gym (Admin)"
                        : emp.name}
                    </div>
                    <div
                      className={`text-[10px] truncate ${
                        activo ? "text-zinc-800 font-semibold" : "text-zinc-400"
                      }`}
                    >
                      {ETIQUETA_ROL[emp.role] || emp.role}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-8 flex flex-col bg-zinc-950/30">
            {contactoActivo ? (
              <>
                <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-900/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">
                      {contactoActivo.role === "admin"
                        ? "CG Center Gym (Administración)"
                        : contactoActivo.name}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {ETIQUETA_ROL[contactoActivo.role] || contactoActivo.role}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ mode: "mine" })}
                      className="inline-flex items-center gap-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs px-3 py-1.5 rounded-xl cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5 text-lime-400" /> Limpiar
                      mi chat
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ mode: "admin" })}
                        className="inline-flex items-center gap-1.5 bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 font-bold text-xs px-3 py-1.5 rounded-xl cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Vaciar chat a 0
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 p-4 space-y-3 max-h-[340px] overflow-y-auto">
                  {conversacionActual.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-zinc-500 py-12 text-center">
                      No hay mensajes en esta conversación. Escribí abajo para
                      iniciar el chat privado con{" "}
                      {contactoActivo.role === "admin"
                        ? "Administración"
                        : contactoActivo.name}
                      .
                    </div>
                  ) : (
                    conversacionActual.map((m) => {
                      const esMio = (m.sender?._id || m.sender) === user._id;
                      const hora = new Date(m.createdAt).toLocaleTimeString(
                        "es-AR",
                        { hour: "2-digit", minute: "2-digit" },
                      );
                      return (
                        <div
                          key={m._id}
                          className={`flex flex-col ${
                            esMio ? "items-end" : "items-start"
                          }`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm space-y-1.5 ${
                              esMio
                                ? "bg-lime-400 text-zinc-950 rounded-br-sm"
                                : "bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-bl-sm"
                            }`}
                          >
                            {m.image?.url && (
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewImage?.({
                                    url: m.image.url,
                                    title: "Imagen compartida en chat",
                                  })
                                }
                                className="block rounded-xl overflow-hidden border border-black/20 bg-black/15 cursor-pointer"
                              >
                                <img
                                  src={m.image.url}
                                  alt="Adjunto"
                                  className="max-h-64 max-w-full w-auto h-auto object-contain mx-auto"
                                />
                              </button>
                            )}
                            {m.body && (
                              <p className="leading-snug break-words">
                                {m.body}
                              </p>
                            )}
                            <div
                              className={`text-[10px] text-right ${
                                esMio ? "text-zinc-800" : "text-zinc-500"
                              }`}
                            >
                              {hora} hs
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  onSubmit={handleEnviar}
                  className="p-3 border-t border-zinc-800 bg-zinc-900/70 space-y-2"
                >
                  {isAdmin && (
                    <div className="flex items-center justify-between px-1">
                      <label className="inline-flex items-center gap-2 text-xs text-amber-300 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isPopup}
                          onChange={(e) => setIsPopup(e.target.checked)}
                          className="accent-amber-400"
                        />
                        <BellRing className="w-3.5 h-3.5" />
                        Enviar como Aviso Urgente (Pop-up)
                      </label>
                    </div>
                  )}

                  {imageFile && (
                    <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-lime-400">
                      <span className="truncate">📷 {imageFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setImageFile(null)}
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <label
                      className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-lime-400 text-zinc-300 hover:text-lime-400 cursor-pointer shrink-0"
                      title="Adjuntar imagen"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*,.heic,.heif"
                        className="hidden"
                        onChange={(e) =>
                          setImageFile(e.target.files?.[0] || null)
                        }
                      />
                    </label>

                    <input
                      type="text"
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder={`Escribí un mensaje privado para ${
                        contactoActivo.role === "admin"
                          ? "Administración"
                          : contactoActivo.name
                      }...`}
                      className="flex-1 bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                    />

                    <button
                      type="submit"
                      disabled={sending}
                      className="bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sending ? "..." : "Enviar"}</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 p-6">
                Seleccioná un integrante del equipo a la izquierda para chatear.
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
