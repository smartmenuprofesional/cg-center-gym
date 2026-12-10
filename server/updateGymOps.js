require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const User = require("./models/User");
const Product = require("./models/Product");
const Transaction = require("./models/Transaction");

const run = async () => {
  try {
    await connectDB();

    // 1. Actualizar cuenta Admin sin nombre personal -> "CG Center Gym"
    await User.findOneAndUpdate(
      { role: "admin" },
      {
        $set: {
          name: "CG Center Gym",
          positionTitle: "Administración Oficial",
          permissions: { canCreateRoutines: true, canGivePoints: true },
        },
      },
    );

    // 2. Permisos iniciales del equipo
    await User.updateMany(
      { role: "trainer" },
      {
        $set: { permissions: { canCreateRoutines: true, canGivePoints: true } },
      },
    );
    await User.updateMany(
      { role: "employee" },
      {
        $set: {
          permissions: { canCreateRoutines: false, canGivePoints: true },
        },
      },
    );
    await User.updateMany(
      { role: "maintenance" },
      {
        $set: {
          permissions: { canCreateRoutines: false, canGivePoints: false },
        },
      },
    );

    // 3. Productos reales de cantina y suplementos
    await Product.deleteMany({});
    await Product.insertMany([
      {
        name: "Agua Chica",
        price: 1000,
        pointsAwarded: 10,
        isRedeemable: true,
        redeemCostPoints: 80,
      },
      {
        name: "Agua Grande",
        price: 1500,
        pointsAwarded: 15,
        isRedeemable: true,
        redeemCostPoints: 110,
      },
      {
        name: "Gatorade",
        price: 2500,
        pointsAwarded: 20,
        isRedeemable: true,
        redeemCostPoints: 180,
      },
      {
        name: "Rockstar",
        price: 2500,
        pointsAwarded: 20,
        isRedeemable: false,
        redeemCostPoints: 0,
      },
      {
        name: "Ensalada de Frutas",
        price: 3000,
        pointsAwarded: 25,
        isRedeemable: true,
        redeemCostPoints: 220,
      },
      {
        name: "Monster",
        price: 3500,
        pointsAwarded: 30,
        isRedeemable: false,
        redeemCostPoints: 0,
      },
      {
        name: "Yogur Griego",
        price: 3500,
        pointsAwarded: 30,
        isRedeemable: true,
        redeemCostPoints: 250,
      },
    ]);

    // 4. Socios de ejemplo con distintos estados de vencimiento
    const salt = await bcrypt.genSalt(10);
    const pass = await bcrypt.hash("123456", salt);
    const hoy = new Date();
    const enTresDias = new Date(hoy.getTime() + 3 * 24 * 60 * 60 * 1000);
    const ayer = new Date(hoy.getTime() - 24 * 60 * 60 * 1000);

    await User.deleteMany({
      role: "client",
      email: { $ne: "valentina@cgcenter.com" },
    });
    await User.insertMany([
      {
        name: "Lucas Fernández",
        email: "lucas@cgcenter.com",
        password: pass,
        dni: "36111222",
        role: "client",
        membership: {
          status: "active",
          plan: "Cuota Mensual ($45.000)",
          dueDate: enTresDias,
          graceClassesUsed: 0,
        },
        points: { monthly: 620, total: 1900 },
      },
      {
        name: "Camila Herrera",
        email: "camila@cgcenter.com",
        password: pass,
        dni: "39444555",
        role: "client",
        membership: {
          status: "active",
          plan: "Quincena ($37.000)",
          dueDate: hoy,
          graceClassesUsed: 0,
        },
        points: { monthly: 410, total: 1200 },
      },
      {
        name: "Martín Sosa",
        email: "martin.socio@cgcenter.com",
        password: pass,
        dni: "35888999",
        role: "client",
        membership: {
          status: "due",
          plan: "Cuota Mensual ($45.000)",
          dueDate: ayer,
          graceClassesUsed: 2,
        },
        points: { monthly: 890, total: 3100 },
      },
    ]);

    console.log(
      "✓ Cuenta Admin renombrada a CG Center Gym, permisos, productos y socios actualizados.",
    );
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

run();
