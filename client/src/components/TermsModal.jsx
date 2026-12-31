import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";

export default function TermsModal({
  onAccept,
  label = "Bases y Condiciones",
} = {}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className="underline hover:text-lime-400 transition cursor-pointer"
      >
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl bg-zinc-900 border border-zinc-700 p-6 text-left text-zinc-300 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-white font-black text-base">
                <ShieldCheck className="w-5 h-5 text-lime-400 shrink-0" />
                <span>Bases y Condiciones · CG Center Gym</span>
              </div>
              <button
                type="button"
                aria-label="Cerrar bases y condiciones"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <p>
                <strong className="text-white">
                  1. Solicitud de Alta e Identificación:
                </strong>{" "}
                El registro digital genera una solicitud de socio sujeta a
                validación presencial o por canal oficial de CG Center Gym (Av.
                Roca 523, San Miguel de Tucumán) junto con el abono del plan
                elegido.
              </p>

              <p>
                <strong className="text-white">
                  2. Aptitud Física y Responsabilidad Personal:
                </strong>{" "}
                El socio declara encontrarse en condiciones físicas y de salud
                aptas para la práctica de musculación y clases grupales,
                comprometiéndose a presentar certificado de apto médico cuando
                la administración lo solicite.
              </p>

              <p>
                <strong className="text-white">
                  3. Normas de Convivencia e Higiene en Sala:
                </strong>{" "}
                Es obligatorio el uso de toalla personal durante el
                entrenamiento, calzado deportivo cerrado y el ordenamiento de
                discos, barras y mancuernas al finalizar cada ejercicio.
              </p>

              <p>
                <strong className="text-white">
                  4. Naturaleza de los Puntos:
                </strong>{" "}
                Los puntos acumulados en la plataforma de{" "}
                <strong>CG Center Gym</strong> constituyen un beneficio
                promocional de fidelización exclusivo para socios.{" "}
                <strong>
                  No poseen valor monetario, no son canjeables por dinero en
                  efectivo
                </strong>
                , no generan saldo a favor ni son transferibles a terceros.
              </p>

              <p>
                <strong className="text-white">
                  5. Requisito de Cuota al Día para Premios y Canjes:
                </strong>{" "}
                Para participar por premios de desafíos (semanales, mensuales o
                anuales) y para efectuar cualquier canje de puntos,{" "}
                <strong>
                  el socio deberá encontrarse con su cuota social al día (sin
                  deuda vencida ni saldo pendiente)
                </strong>{" "}
                al momento del cierre del desafío y del retiro del premio. En
                caso de mora, el premio pasará automáticamente al siguiente
                participante que cumpla con este requisito.
              </p>

              <p>
                <strong className="text-white">
                  6. Reserva de Derechos del Gimnasio:
                </strong>{" "}
                <strong>CG Center Gym se reserva todos los derechos</strong> de
                modificar, suspender o actualizar sin previo aviso la tabla de
                puntajes, los premios disponibles, los horarios de clases, los
                aranceles y las condiciones del programa, así como de anular
                puntos acreditados por error o uso indebido del sistema.
              </p>

              <p>
                <strong className="text-white">
                  7. Comunidad y Contenido Multimedia:
                </strong>{" "}
                Las publicaciones e imágenes compartidas en el muro tienen una
                vigencia automática de 24 horas y deben respetar las normas de
                convivencia del establecimiento. La Administración podrá
                eliminar cualquier contenido inapropiado y suspender el acceso
                ante incumplimientos del reglamento interno.
              </p>

              <p>
                <strong className="text-white">
                  8. Protección de Datos Personales:
                </strong>{" "}
                Los datos aportados (nombre, apellido, DNI, teléfono y correo)
                se resguardan confidencialmente conforme a la Ley 25.326 y se
                utilizan únicamente para la gestión interna de socios y rutinas
                del gimnasio.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onAccept?.();
                setOpen(false);
              }}
              className="w-full py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-black text-xs cursor-pointer"
            >
              {onAccept ? "Aceptar Bases y Condiciones" : "Aceptar y Cerrar"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
