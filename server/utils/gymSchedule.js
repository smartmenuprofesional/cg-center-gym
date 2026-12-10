const DIAS_ES = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

// Obtiene día y minutos actuales en hora oficial de Tucumán (UTC-3)
function obtenerAhoraTucuman() {
  const ahora = new Date();
  const opciones = {
    timeZone: "America/Argentina/Tucuman",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  };
  const partes = new Intl.DateTimeFormat("es-AR", opciones).formatToParts(
    ahora,
  );
  const getPart = (type) => partes.find((p) => p.type === type)?.value || "";

  const weekdayRaw = getPart("weekday").toLowerCase();
  const mapaDias = {
    domingo: "Domingo",
    lunes: "Lunes",
    martes: "Martes",
    miércoles: "Miércoles",
    miercoles: "Miércoles",
    jueves: "Jueves",
    viernes: "Viernes",
    sábado: "Sábado",
    sabado: "Sábado",
  };
  const diaNombre = mapaDias[weekdayRaw] || DIAS_ES[ahora.getDay()];
  const hora = parseInt(getPart("hour") || "0", 10);
  const minuto = parseInt(getPart("minute") || "0", 10);
  const minutosDelDia = hora * 60 + minuto;
  const hhmm = `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;

  // Fecha YYYY-MM-DD en Tucumán
  const fechaISO = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Tucuman",
  }).format(ahora);

  return { diaNombre, minutosDelDia, hhmm, fechaISO };
}

function aMinutos(hhmm) {
  if (!hhmm || !hhmm.includes(":")) return 0;
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10) || 0);
  if (h === 0 && m === 0) return 24 * 60; // "00:00" como cierre de medianoche
  return h * 60 + m;
}

// Verifica si el gimnasio está abierto para consultas de socios
function estaGimnasioAbierto() {
  const { diaNombre, minutosDelDia, hhmm } = obtenerAhoraTucuman();

  if (diaNombre === "Domingo") {
    return {
      open: false,
      diaNombre,
      hhmm,
      reason: "Los domingos el gimnasio permanece cerrado.",
    };
  }

  if (diaNombre === "Sábado") {
    const abierto = minutosDelDia >= 9 * 60 && minutosDelDia < 21 * 60;
    return {
      open: abierto,
      diaNombre,
      hhmm,
      reason: abierto
        ? "Gimnasio abierto (Sábados 09:00 a 21:00 hs)"
        : "Fuera de horario de atención (Sábados de 09:00 a 21:00 hs).",
    };
  }

  // Lunes a Viernes: 06:00 a 00:00 hs
  const abierto = minutosDelDia >= 6 * 60 && minutosDelDia < 24 * 60;
  return {
    open: abierto,
    diaNombre,
    hhmm,
    reason: abierto
      ? "Gimnasio abierto (Lun a Vie 06:00 a 00:00 hs)"
      : "Fuera de horario de atención (Lun a Vie de 06:00 a 00:00 hs).",
  };
}

// Verifica si un miembro del staff (trainer o employee) está en su turno ahora
function estaStaffEnTurno(staffUser) {
  const gymStatus = estaGimnasioAbierto();
  if (!gymStatus.open) return false;

  const sched = staffUser.workSchedule;
  if (!sched || !Array.isArray(sched.days) || sched.days.length === 0) {
    return true; // Si no tiene restricción cargada, disponible en horario del gym
  }

  if (!sched.days.includes(gymStatus.diaNombre)) return false;

  const inicio = aMinutos(sched.startTime || "06:00");
  const fin = aMinutos(sched.endTime || "23:59");
  return gymStatus.minutosDelDia >= inicio && gymStatus.minutosDelDia <= fin;
}

module.exports = {
  obtenerAhoraTucuman,
  estaGimnasioAbierto,
  estaStaffEnTurno,
};
