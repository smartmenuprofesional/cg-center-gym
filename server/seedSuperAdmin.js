require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const User = require("./models/User");

const run = async () => {
  try {
    await connectDB();

    const SUPER_EMAIL = "soporte5693@cgcenter.com"; // Cambialo por tu correo personal
    const SUPER_PASS = "CGMaster2026!"; // Cambialo por tu contraseña secreta

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(SUPER_PASS, salt);

    await User.findOneAndUpdate(
      { role: "superadmin" },
      {
        name: "Soporte Técnico Master",
        email: SUPER_EMAIL,
        password: hash,
        role: "superadmin",
        positionTitle: "Super Admin",
        permissions: { canCreateRoutines: true, canGivePoints: true },
        membership: { status: "active", plan: "Master" },
      },
      { upsert: true, new: true },
    );

    // Sincronizar puntos iniciales de los socios existentes a los 4 contadores
    const socios = await User.find({ role: "client" });
    for (const s of socios) {
      const base = s.points?.monthly || 0;
      s.points.weekly = Math.round(base * 0.3);
      s.points.annual = s.points?.total || base;
      s.points.redeemable = base;
      await s.save();
    }

    console.log("✓ Super Admin oculto creado con éxito.");
    console.log(`  Correo: ${SUPER_EMAIL}`);
    console.log(`  Clave:  ${SUPER_PASS}`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

run();
