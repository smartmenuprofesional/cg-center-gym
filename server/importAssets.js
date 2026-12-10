require("dotenv").config();
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const { cloudinary } = require("./config/cloudinary");
const Machine = require("./models/Machine");
const SiteConfig = require("./models/SiteConfig");
const User = require("./models/User");
const ClassSession = require("./models/ClassSession");
const Routine = require("./models/Routine");
const Message = require("./models/Message");

const DOWNLOADS_DIR = "C:\\Users\\Usuario\\Downloads";

const CATALOGO_MAQUINAS = [
  { file: "Prensa.jpeg", name: "Prensa 45°", muscleGroup: "Piernas y Glúteos" },
  {
    file: "Hack.jpeg",
    name: "Sentadilla Hack",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Sentadilla péndulo.jpeg",
    name: "Sentadilla Péndulo",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Sentadilla sissy.jpeg",
    name: "Sentadilla Sissy",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Sillón de cuádriceps.jpeg",
    name: "Sillón de Cuádriceps",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Sillón de isquios.jpeg",
    name: "Sillón de Isquios",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Camilla de isquios.jpeg",
    name: "Camilla de Isquios",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Curl de isquios parado.jpeg",
    name: "Curl de Isquios Parado",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Hip thrust.jpeg",
    name: "Hip Thrust",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Patada de glúteo.jpeg",
    name: "Patada de Glúteo",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Sillón de aductores y abductores.jpeg",
    name: "Aductores y Abductores",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Pantorrilla sentado.jpeg",
    name: "Pantorrilla Sentado",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Smith.jpeg",
    name: "Multipower / Smith",
    muscleGroup: "Piernas y Glúteos",
  },
  {
    file: "Jalón al pecho.jpeg",
    name: "Jalón al Pecho",
    muscleGroup: "Espalda",
  },
  { file: "Remo Gironda.jpeg", name: "Remo Gironda", muscleGroup: "Espalda" },
  { file: "Remo T.jpeg", name: "Remo T", muscleGroup: "Espalda" },
  { file: "Remo hammer.jpeg", name: "Remo Hammer", muscleGroup: "Espalda" },
  { file: "Banco plano.jpeg", name: "Banco Plano", muscleGroup: "Pecho" },
  {
    file: "Banco inclinado.jpeg",
    name: "Banco Inclinado",
    muscleGroup: "Pecho",
  },
  { file: "Mariposa.jpeg", name: "Mariposa / Peck Deck", muscleGroup: "Pecho" },
  {
    file: "Máquina de hombros.jpeg",
    name: "Máquina de Hombros",
    muscleGroup: "Hombros y Brazos",
  },
  {
    file: "Elevación lateral.jpeg",
    name: "Elevación Lateral",
    muscleGroup: "Hombros y Brazos",
  },
  {
    file: "Banco scott.jpeg",
    name: "Banco Scott",
    muscleGroup: "Hombros y Brazos",
  },
  {
    file: "Polea.jpeg",
    name: "Polea Multifunción",
    muscleGroup: "Hombros y Brazos",
  },
  {
    file: "Máquina paralela.jpeg",
    name: "Máquina Paralela / Fondos",
    muscleGroup: "Funcional y Core",
  },
];

const normalizar = (str) =>
  str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const buscarArchivoEnDownloads = (nombreEsperado) => {
  const archivos = fs.readdirSync(DOWNLOADS_DIR);
  const objetivo = normalizar(nombreEsperado);
  const encontrado = archivos.find((f) => normalizar(f) === objetivo);
  return encontrado ? path.join(DOWNLOADS_DIR, encontrado) : null;
};

const subirArchivo = async (filePath, folder, customTransform = null) => {
  const options = {
    folder,
    resource_type: "image",
    format: "webp",
    transformation: customTransform || [
      { width: 1000, crop: "limit" },
      { quality: "auto" },
    ],
  };
  return cloudinary.uploader.upload(filePath, options);
};

const ejecutarImportacion = async () => {
  try {
    await connectDB();

    console.log("1. Subiendo logo y fotos de fachada a Cloudinary...");
    const logoPath = buscarArchivoEnDownloads("logo.jpeg");
    const cercaPath = buscarArchivoEnDownloads("cgcerca.jpeg");
    const intermedioPath = buscarArchivoEnDownloads("cgintermedio.jpeg");
    const lejosPath = buscarArchivoEnDownloads("cglejos.jpeg");

    const [logoRes, cercaRes, intermedioRes, lejosRes] = await Promise.all([
      logoPath ? subirArchivo(logoPath, "cg-center-gym/branding") : null,
      cercaPath ? subirArchivo(cercaPath, "cg-center-gym/branding") : null,
      intermedioPath
        ? subirArchivo(intermedioPath, "cg-center-gym/branding")
        : null,
      lejosPath ? subirArchivo(lejosPath, "cg-center-gym/branding") : null,
    ]);

    await SiteConfig.findOneAndUpdate(
      { key: "main" },
      {
        key: "main",
        logoUrl: logoRes?.secure_url || "",
        heroPhotos: {
          cerca: cercaRes?.secure_url || "",
          intermedio: intermedioRes?.secure_url || "",
          lejos: lejosRes?.secure_url || "",
        },
        banner: {
          active: true,
          type: "open",
          badge: "🟢 Lunes 8 de Diciembre · Abrimos Normal",
          title: "¡Este 8 de Diciembre entrenamos en horario normal!",
          description:
            "Sala de musculación y clases abiertas con normalidad en Av. Roca 523. ¡Te esperamos!",
        },
        specialClassNotice: {
          active: true,
          title: "Nueva Clase de Stretching · Prof. Diego",
          schedule: "Comienza la próxima semana · Días y horarios a confirmar",
        },
        gymHours: {
          weekdays: "06:00 a 00:00 hs",
          saturday: "09:00 a 21:00 hs",
        },
        plans: [
          {
            name: "Quincena",
            price: "$37.000",
            subtitle: "Acceso por 15 días · Musculación + Funcional",
            highlight: false,
          },
          {
            name: "Cuota Mensual",
            price: "$45.000",
            subtitle:
              "Efectivo / Transferencia ($47.000 lista) · Musculación + Funcional",
            highlight: true,
          },
          {
            name: "Gym + Artes Marciales",
            price: "$80.000",
            subtitle: "Pase combinado Musculación + Invictus Artes Marciales",
            highlight: false,
          },
          {
            name: "Promo 3 Meses",
            price: "$120.000",
            subtitle: "Pack trimestral con precio congelado",
            highlight: false,
          },
          {
            name: "Promo 6 Meses",
            price: "$280.000",
            subtitle: "Pack semestral pase libre",
            highlight: false,
          },
          {
            name: "Promo Anual",
            price: "$420.000",
            subtitle: "Todo el año ilimitado en CG Center Gym",
            highlight: false,
          },
        ],
      },
      { upsert: true, new: true },
    );
    console.log("   -> Inicio Público y Branding guardados.");

    console.log(
      "2. Subiendo las 25 máquinas a Cloudinary y armando catálogo...",
    );
    await Machine.deleteMany({});
    const maquinasGuardadas = {};

    for (const item of CATALOGO_MAQUINAS) {
      const rutaLocal = buscarArchivoEnDownloads(item.file);
      if (!rutaLocal) {
        console.warn(`   [Aviso] No se encontró en Downloads: ${item.file}`);
        continue;
      }
      const subida = await subirArchivo(rutaLocal, "cg-center-gym/maquinas");
      const doc = await Machine.create({
        name: item.name,
        muscleGroup: item.muscleGroup,
        image: { url: subida.secure_url, public_id: subida.public_id },
      });
      maquinasGuardadas[item.name] = doc;
      console.log(`   ✓ ${item.name}`);
    }

    console.log(
      "3. Cargando staff real de María y clases (Musculación + Funcional)...",
    );
    await Promise.all([
      User.deleteMany({}),
      ClassSession.deleteMany({}),
      Routine.deleteMany({}),
      Message.deleteMany({}),
    ]);

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash("123456", salt);

    const [
      adminMaria,
      profMicaela,
      profFranco,
      profDiego,
      recFernanda,
      recEnzo,
      mantenimiento,
      sociaValentina,
    ] = await User.insertMany([
      {
        name: "María · Administración CG",
        email: "maria@cgcenter.com",
        password: passwordHash,
        role: "admin",
        positionTitle: "Dirección General",
        membership: { status: "active", plan: "Staff Admin" },
      },
      {
        name: "Prof. Micaela",
        email: "micaela@cgcenter.com",
        password: passwordHash,
        role: "trainer",
        positionTitle: "Profesora de Funcional y Sala",
        membership: { status: "active", plan: "Staff Profesores" },
      },
      {
        name: "Prof. Franco",
        email: "franco@cgcenter.com",
        password: passwordHash,
        role: "trainer",
        positionTitle: "Profesor de Funcional y Sala",
        membership: { status: "active", plan: "Staff Profesores" },
      },
      {
        name: "Prof. Diego",
        email: "diego@cgcenter.com",
        password: passwordHash,
        role: "trainer",
        positionTitle: "Profesor de Stretching",
        membership: { status: "active", plan: "Staff Profesores" },
      },
      {
        name: "Fernanda · Recepción Mañana",
        email: "fernanda@cgcenter.com",
        password: passwordHash,
        role: "employee",
        positionTitle: "Recepción Turno Mañana",
        membership: { status: "active", plan: "Staff Recepción" },
      },
      {
        name: "Enzo · Recepción Tarde",
        email: "enzo@cgcenter.com",
        password: passwordHash,
        role: "employee",
        positionTitle: "Recepción Turno Tarde",
        membership: { status: "active", plan: "Staff Recepción" },
      },
      {
        name: "Equipo Mantenimiento CG",
        email: "sala@cgcenter.com",
        password: passwordHash,
        role: "maintenance",
        positionTitle: "Mantenimiento y Cuidado de Sala",
        membership: { status: "active", plan: "Staff Instalaciones" },
      },
      {
        name: "Valentina Morales",
        email: "valentina@cgcenter.com",
        password: passwordHash,
        dni: "38456123",
        phone: "3815551234",
        role: "client",
        membership: { status: "active", plan: "Cuota Mensual ($45.000)" },
        points: { monthly: 1250, total: 4800 },
        assignedTrainer: null,
      },
    ]);

    sociaValentina.assignedTrainer = profFranco._id;
    await sociaValentina.save();

    // Clases de Funcional (sin horarios de Invictus en la grilla)
    await ClassSession.insertMany([
      {
        title: "Funcional Turno Mañana",
        category: "funcional",
        dayOfWeek: "Lunes",
        startTime: "09:00",
        endTime: "10:00",
        trainer: profMicaela._id,
        maxCapacity: 15,
      },
      {
        title: "Funcional Turno Mañana",
        category: "funcional",
        dayOfWeek: "Miércoles",
        startTime: "09:00",
        endTime: "10:00",
        trainer: profMicaela._id,
        maxCapacity: 15,
      },
      {
        title: "Funcional Turno Mañana",
        category: "funcional",
        dayOfWeek: "Viernes",
        startTime: "09:00",
        endTime: "10:00",
        trainer: profMicaela._id,
        maxCapacity: 15,
      },
      {
        title: "Funcional Turno Tarde",
        category: "funcional",
        dayOfWeek: "Martes",
        startTime: "20:00",
        endTime: "21:00",
        trainer: profFranco._id,
        maxCapacity: 15,
        bookedUsers: [sociaValentina._id],
      },
      {
        title: "Funcional Turno Tarde",
        category: "funcional",
        dayOfWeek: "Jueves",
        startTime: "20:00",
        endTime: "21:00",
        trainer: profFranco._id,
        maxCapacity: 15,
        bookedUsers: [sociaValentina._id],
      },
      {
        title: "Funcional Sábado",
        category: "funcional",
        dayOfWeek: "Sábado",
        startTime: "10:00",
        endTime: "11:00",
        trainer: profMicaela._id,
        maxCapacity: 18,
      },
    ]);

    // Rutina de ejemplo con las fotos reales de las máquinas ya enlazadas
    const prensa = maquinasGuardadas["Prensa 45°"];
    const sillonCuad = maquinasGuardadas["Sillón de Cuádriceps"];
    const camillaIsq = maquinasGuardadas["Camilla de Isquios"];
    const hipThrust = maquinasGuardadas["Hip Thrust"];

    await Routine.create({
      title: "Día 1 · Tren Inferior",
      client: sociaValentina._id,
      trainer: profFranco._id,
      exercises: [
        {
          name: "Prensa 45°",
          sets: "4",
          reps: "10",
          weight: "80 kg",
          machineImage: prensa ? prensa.image : { url: "", public_id: "" },
          completed: true,
        },
        {
          name: "Sillón de Cuádriceps",
          sets: "4",
          reps: "12",
          weight: "35 kg",
          machineImage: sillonCuad
            ? sillonCuad.image
            : { url: "", public_id: "" },
          completed: false,
        },
        {
          name: "Camilla de Isquios",
          sets: "3",
          reps: "12",
          weight: "25 kg",
          machineImage: camillaIsq
            ? camillaIsq.image
            : { url: "", public_id: "" },
          completed: false,
        },
        {
          name: "Hip Thrust",
          sets: "4",
          reps: "10",
          weight: "50 kg",
          machineImage: hipThrust
            ? hipThrust.image
            : { url: "", public_id: "" },
          completed: false,
        },
      ],
    });

    await Message.create({
      sender: adminMaria._id,
      targetRole: "all",
      subject: "¡Bienvenidos a CG Center Gym!",
      body: "Este 8 de diciembre abrimos con normalidad en Av. Roca 523. ¡Y la próxima semana sumamos clases de Stretching con el Prof. Diego!",
    });

    console.log("\n¡TODO IMPORTADO CON ÉXITO!");
    console.log("Usuarios reales creados (clave para todos: 123456):");
    console.log("- Admin:       maria@cgcenter.com");
    console.log("- Funcional:   micaela@cgcenter.com | franco@cgcenter.com");
    console.log("- Stretching:  diego@cgcenter.com");
    console.log(
      "- Recepción:   fernanda@cgcenter.com (Mañana) | enzo@cgcenter.com (Tarde)",
    );
    console.log(
      "- Sala:        sala@cgcenter.com (Mantenimiento y Cuidado de Sala)",
    );
    console.log("- Socia:       valentina@cgcenter.com");
    process.exit(0);
  } catch (error) {
    console.error("Error importando assets:", error);
    process.exit(1);
  }
};

ejecutarImportacion();
