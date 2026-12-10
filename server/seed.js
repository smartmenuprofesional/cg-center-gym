require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const User = require("./models/User");
const ClassSession = require("./models/ClassSession");
const Routine = require("./models/Routine");
const Message = require("./models/Message");

const seedDatabase = async () => {
  try {
    await connectDB();

    // Limpiar colecciones previas para evitar duplicados al re-ejecutar
    await Promise.all([
      User.deleteMany({}),
      ClassSession.deleteMany({}),
      Routine.deleteMany({}),
      Message.deleteMany({}),
    ]);

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash("123456", salt);

    // 1. Crear usuarios de prueba para los 4 roles
    const [adminMaria, profeFranco, profeMartin, recepcion, sociaValentina] =
      await User.insertMany([
        {
          name: "María · Administración CG",
          email: "admin@cgcenter.com",
          password: passwordHash,
          role: "admin",
          membership: { status: "active", plan: "Staff Admin" },
        },
        {
          name: "Profe Franco Jiménez",
          email: "franco@cgcenter.com",
          password: passwordHash,
          role: "trainer",
          membership: { status: "active", plan: "Staff Sala" },
        },
        {
          name: "Profe Martín · Team Invictus",
          email: "martin@cgcenter.com",
          password: passwordHash,
          role: "trainer",
          membership: { status: "active", plan: "Staff Combate" },
        },
        {
          name: "Recepción Av. Roca",
          email: "recepcion@cgcenter.com",
          password: passwordHash,
          role: "employee",
          membership: { status: "active", plan: "Staff Recepción" },
        },
        {
          name: "Valentina Morales",
          email: "valentina@cgcenter.com",
          password: passwordHash,
          dni: "38456123",
          phone: "3815551234",
          role: "client",
          membership: { status: "active", plan: "Pase Libre" },
          points: { monthly: 1250, total: 4800 },
        },
      ]);

    // Vincular instructor asignado a la socia
    sociaValentina.assignedTrainer = profeFranco._id;
    await sociaValentina.save();

    // 2. Crear grilla inicial de clases
    await ClassSession.insertMany([
      {
        title: "Funcional Matutino",
        category: "funcional",
        dayOfWeek: "Lunes",
        startTime: "09:00",
        endTime: "10:00",
        trainer: profeFranco._id,
        maxCapacity: 15,
      },
      {
        title: "Funcional Matutino",
        category: "funcional",
        dayOfWeek: "Miércoles",
        startTime: "09:00",
        endTime: "10:00",
        trainer: profeFranco._id,
        maxCapacity: 15,
      },
      {
        title: "Funcional Matutino",
        category: "funcional",
        dayOfWeek: "Viernes",
        startTime: "09:00",
        endTime: "10:00",
        trainer: profeFranco._id,
        maxCapacity: 15,
      },
      {
        title: "Funcional Nocturno",
        category: "funcional",
        dayOfWeek: "Martes",
        startTime: "20:00",
        endTime: "21:00",
        trainer: profeFranco._id,
        maxCapacity: 15,
        bookedUsers: [sociaValentina._id],
      },
      {
        title: "Funcional Nocturno",
        category: "funcional",
        dayOfWeek: "Jueves",
        startTime: "20:00",
        endTime: "21:00",
        trainer: profeFranco._id,
        maxCapacity: 15,
        bookedUsers: [sociaValentina._id],
      },
      {
        title: "Funcional Sábado",
        category: "funcional",
        dayOfWeek: "Sábado",
        startTime: "09:00",
        endTime: "10:00",
        trainer: profeFranco._id,
        maxCapacity: 18,
      },
      {
        title: "Kick Boxing Team Invictus",
        category: "kick",
        dayOfWeek: "Viernes",
        startTime: "20:00",
        endTime: "21:30",
        trainer: profeMartin._id,
        maxCapacity: 14,
        bookedUsers: [sociaValentina._id],
      },
      {
        title: "Boxeo Técnico",
        category: "boxeo",
        dayOfWeek: "Martes",
        startTime: "19:00",
        endTime: "20:30",
        trainer: profeMartin._id,
        maxCapacity: 14,
      },
    ]);

    // 3. Crear rutina inicial asignada
    await Routine.create({
      title: "Día 1 · Tren Inferior y Core",
      client: sociaValentina._id,
      trainer: profeFranco._id,
      exercises: [
        {
          name: "Sentadilla en Jaula / Libre",
          sets: "4",
          reps: "10",
          weight: "40 kg",
          completed: true,
        },
        {
          name: "Prensa 45°",
          sets: "4",
          reps: "12",
          weight: "80 kg",
          completed: true,
        },
        {
          name: "Camilla de Isquiotibiales",
          sets: "3",
          reps: "15",
          weight: "25 kg",
          completed: false,
        },
        {
          name: "Plancha Abdominal Isométrica",
          sets: "3",
          reps: "45 seg",
          weight: "Corporal",
          completed: false,
        },
      ],
    });

    // 4. Crear mensaje inicial de bienvenida
    await Message.create({
      sender: adminMaria._id,
      targetRole: "all",
      subject: "¡Bienvenidos a la App Oficial de CG Center Gym!",
      body: "Ya podés reservar tus turnos semanales, ver tu rutina con fotos de cada máquina y sumar puntos por asistencia en Av. Roca 523.",
    });

    console.log("Base de datos inicializada correctamente.");
    console.log("Usuarios creados (contraseña para todos: 123456):");
    console.log("- Admin:     admin@cgcenter.com");
    console.log("- Profe:     franco@cgcenter.com");
    console.log("- Combate:   martin@cgcenter.com");
    console.log("- Empleado:  recepcion@cgcenter.com");
    console.log("- Socia:     valentina@cgcenter.com");

    process.exit(0);
  } catch (error) {
    console.error("Error ejecutando seed:", error);
    process.exit(1);
  }
};

seedDatabase();
