import { useState } from "react";
import {
  Dumbbell,
  ArrowLeft,
  Lock,
  CreditCard,
  User,
  Phone,
  Mail,
  Clock,
  CheckCircle2,
  FileText,
  X,
  ShieldCheck,
} from "lucide-react";
import api from "../services/api";

export default function LoginScreen({ config, onSuccess, onBackHome }) {
  const [modo, setModo] = useState("login"); // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [solicitudEnviada, setSolicitudEnviada] = useState("");
  const [showTermsModal, setShowTermsModal] = useState(false);

  // Login híbrido (DNI o Correo)
  const [loginForm, setLoginForm] = useState({
    identifier: "",
    password: "",
  });

  // Registro con DNI obligatorio y Bases y Condiciones
  const [regForm, setRegForm] = useState({
    name: "",
    dni: "",
    phone: "",
    email: "",
    password: "",
    acceptedTerms: false,
    website: "", // Trampa invisible anti-bots
  });

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", {
        identifier: loginForm.identifier,
        email: loginForm.identifier,
        password: loginForm.password,
      });
      localStorage.setItem("cg_token", data.token);
      onSuccess(data.user);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "No se pudo conectar con el servidor. Verificá que el backend esté encendido.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (!regForm.acceptedTerms) {
      setError("Debés aceptar las Bases y Condiciones para continuar.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", regForm);
      setSolicitudEnviada(
        data.message ||
          "¡Solicitud enviada! Avisá en recepción de Av. Roca 523 para que aprueben tu ingreso con tu DNI.",
      );
      setRegForm({
        name: "",
        dni: "",
        phone: "",
        email: "",
        password: "",
        acceptedTerms: false,
        website: "",
      });
    } catch (err) {
      setError(err.response?.data?.error || "No se pudo enviar la solicitud.");
    } finally {
      setLoading(false);
    }
  };

  const accesoRapido = async (candidatos) => {
    setError("");
    setLoading(true);
    const lista = Array.isArray(candidatos) ? candidatos : [candidatos];

    for (const correo of lista) {
      try {
        const { data } = await api.post("/auth/login", {
          identifier: correo,
          email: correo,
          password: "123456",
        });
        localStorage.setItem("cg_token", data.token);
        onSuccess(data.user);
        setLoading(false);
        return;
      } catch (err) {
        if (!err.response) {
          setError("No hay conexión con el servidor (puerto 5000).");
          setLoading(false);
          return;
        }
      }
    }

    setError(
      "No coincidió el correo o la clave de acceso rápido. Verificá que hayas ejecutado el seed.",
    );
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center px-4 py-8">
      {/* MODAL BASES Y CONDICIONES */}
      {showTermsModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-lime-400">
                <ShieldCheck className="w-5 h-5" />
                <h3 className="font-black text-white text-base">
                  Bases y Condiciones · CG Center Gym
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto pr-1 space-y-3 text-xs text-zinc-300 leading-relaxed">
              <div>
                <strong className="text-white block">
                  1. Solicitud de Alta e Identificación
                </strong>
                El registro digital genera una solicitud de socio sujeta a
                validación presencial o por canal oficial de CG Center Gym (Av.
                Roca 523, San Miguel de Tucumán) junto con el abono del plan
                elegido.
              </div>
              <div>
                <strong className="text-white block">
                  2. Aptitud Física y Responsabilidad Personal
                </strong>
                El socio declara encontrarse en condiciones físicas y de salud
                aptas para la práctica de musculación y clases grupales,
                comprometiéndose a presentar certificado de apto médico cuando
                la administración lo solicite.
              </div>
              <div>
                <strong className="text-white block">
                  3. Normas de Convivencia e Higiene en Sala
                </strong>
                Es obligatorio el uso de toalla personal durante el
                entrenamiento, calzado deportivo cerrado y el ordenamiento de
                discos, barras y mancuernas al finalizar cada ejercicio.
              </div>
              <div>
                <strong className="text-white block">
                  4. Programa de Puntos, Ranking y Premios
                </strong>
                Los puntos obtenidos por compras, participación en comunidad o
                promociones son personales, intransferibles, sin valor en dinero
                en efectivo y se rigen por las condiciones vigentes publicadas
                por Administración.
              </div>
              <div>
                <strong className="text-white block">
                  5. Protección de Datos Personales
                </strong>
                Los datos aportados (nombre, apellido, DNI, teléfono y correo)
                se resguardan confidencialmente conforme a la Ley 25.326 y se
                utilizan únicamente para la gestión interna de socios y rutinas
                del gimnasio.
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRegForm((prev) => ({ ...prev, acceptedTerms: true }));
                  setShowTermsModal(false);
                }}
                className="w-full bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs py-3 rounded-xl cursor-pointer"
              >
                Aceptar Bases y Condiciones
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-md space-y-5">
        {onBackHome && (
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al Inicio Público
          </button>
        )}

        <div className="bg-zinc-900/90 border border-zinc-800 rounded-3xl p-6 space-y-5 shadow-2xl">
          <div className="text-center space-y-1.5">
            <img
              src={config?.logoUrl || "/logo-cg.png"}
              alt="CG Center Gym"
              className="w-16 h-16 rounded-full object-cover mx-auto border border-zinc-700"
            />
            <h1 className="text-2xl font-black text-white tracking-tight">
              CG CENTER <span className="text-lime-400">GYM</span>
            </h1>
            <p className="text-xs text-zinc-400">
              {config?.address || "Av. Roca 523 · San Miguel de Tucumán"} ·
              Ingreso con DNI o Correo
            </p>
          </div>

          {/* Selector Iniciar sesión / Solicitar alta */}
          <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 p-1.5 rounded-2xl border border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setModo("login");
                setError("");
                setSolicitudEnviada("");
              }}
              className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                modo === "login"
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setModo("register");
                setError("");
                setSolicitudEnviada("");
              }}
              className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                modo === "register"
                  ? "bg-lime-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Hacerme socio
            </button>
          </div>

          {error && (
            <div className="bg-red-500/15 border border-red-500/40 text-red-200 text-xs rounded-2xl p-3.5">
              {error}
            </div>
          )}

          {solicitudEnviada ? (
            <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-2xl p-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <div className="font-bold text-white text-sm">
                ¡Solicitud registrada!
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {solicitudEnviada}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSolicitudEnviada("");
                  setModo("login");
                }}
                className="bg-lime-400 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Ir a Iniciar sesión
              </button>
            </div>
          ) : modo === "login" ? (
            <form
              onSubmit={handleLogin}
              autoComplete="off"
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Número de DNI (o Correo electrónico)
                </label>
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    name="cg_login_id"
                    autoComplete="off"
                    required
                    placeholder="Ej: 35123456"
                    value={loginForm.identifier}
                    onChange={(e) =>
                      setLoginForm({ ...loginForm, identifier: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    name="cg_login_pass"
                    autoComplete="new-password"
                    required
                    placeholder="••••••"
                    value={loginForm.password}
                    onChange={(e) =>
                      setLoginForm({ ...loginForm, password: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-sm py-3 rounded-2xl cursor-pointer"
              >
                {loading ? "Verificando..." : "Entrar"}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegister}
              autoComplete="off"
              className="space-y-3"
            >
              {/* Campo trampa invisible para bloquear bots de spam */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={regForm.website}
                onChange={(e) =>
                  setRegForm({ ...regForm, website: e.target.value })
                }
                className="hidden"
              />

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Nombre y apellido *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    name="socio_nombre"
                    autoComplete="off"
                    required
                    placeholder="Ej: Lucas Gómez"
                    value={regForm.name}
                    onChange={(e) =>
                      setRegForm({ ...regForm, name: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    DNI (sin puntos) *
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      inputMode="numeric"
                      name="socio_dni"
                      autoComplete="off"
                      required
                      placeholder="35123456"
                      value={regForm.dni}
                      onChange={(e) =>
                        setRegForm({
                          ...regForm,
                          dni: e.target.value.replace(/\D/g, ""),
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                    <input
                      type="tel"
                      name="socio_tel"
                      autoComplete="off"
                      placeholder="381..."
                      value={regForm.phone}
                      onChange={(e) =>
                        setRegForm({ ...regForm, phone: e.target.value })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Creá una contraseña *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    name="socio_nueva_clave"
                    autoComplete="new-password"
                    required
                    placeholder="Mínimo 4 caracteres"
                    value={regForm.password}
                    onChange={(e) =>
                      setRegForm({ ...regForm, password: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Correo electrónico (opcional)
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    name="socio_correo_opc"
                    autoComplete="off"
                    placeholder="Opcional"
                    value={regForm.email}
                    onChange={(e) =>
                      setRegForm({ ...regForm, email: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-lime-400 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              {/* Aceptación obligatoria de Bases y Condiciones */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex items-start gap-2.5">
                <input
                  id="accept-terms-check"
                  type="checkbox"
                  checked={regForm.acceptedTerms}
                  onChange={(e) =>
                    setRegForm({ ...regForm, acceptedTerms: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 accent-lime-400 rounded cursor-pointer shrink-0"
                />
                <label
                  htmlFor="accept-terms-check"
                  className="text-[11px] text-zinc-300 leading-snug cursor-pointer"
                >
                  Leí y acepto las{" "}
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    className="text-lime-400 hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3 h-3 inline" />
                    Bases y Condiciones
                  </button>{" "}
                  de CG Center Gym. *
                </label>
              </div>

              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 text-[11px] text-amber-200 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Tu alta queda pendiente hasta que Recepción o Administración
                  la aprueben en Av. Roca 523.
                </span>
              </div>

              <button
                type="submit"
                disabled={loading || !regForm.acceptedTerms}
                className="w-full bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-black text-sm py-3 rounded-2xl cursor-pointer"
              >
                {loading ? "Enviando solicitud..." : "Solicitar alta de socio"}
              </button>
            </form>
          )}

          {/* Accesos rápidos del equipo */}
          <div className="pt-3 border-t border-zinc-800 space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold flex items-center gap-1">
              <Dumbbell className="w-3 h-3 text-lime-400" /> Accesos rápidos
              equipo (clave: 123456)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: "CG Center Gym (Admin)",
                  emails: ["admin@cgcenter.com", "maria@cgcenter.com"],
                },
                {
                  label: "Prof. Micaela",
                  emails: ["micaela@cgcenter.com"],
                },
                {
                  label: "Prof. Franco",
                  emails: ["franco@cgcenter.com"],
                },
                {
                  label: "Prof. Diego",
                  emails: ["diego@cgcenter.com"],
                },
                {
                  label: "Fernanda (Rec.)",
                  emails: ["fernanda@cgcenter.com"],
                },
                {
                  label: "Enzo (Rec.)",
                  emails: ["enzo@cgcenter.com"],
                },
              ].map((acc) => (
                <button
                  key={acc.label}
                  type="button"
                  onClick={() => accesoRapido(acc.emails)}
                  className="text-[11px] bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-2.5 py-1.5 rounded-lg cursor-pointer"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
