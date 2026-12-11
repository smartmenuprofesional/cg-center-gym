require("dotenv").config();
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const xlsx = require("xlsx");
const User = require("./models/User");

function formatearNombre(texto) {
  if (!texto) return "Socio CG Center";
  return String(texto)
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

async function importarSocios() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("Falta MONGO_URI en el archivo server/.env");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Conectado a MongoDB Atlas");

    await User.updateMany({ email: null }, { $unset: { email: "" } });
    await User.collection.dropIndex("email_1").catch(() => {});
    await User.collection.createIndex(
      { email: 1 },
      { unique: true, sparse: true },
    );

    const archivoExcel = path.join(__dirname, "activos diciembre.xlsx");
    const workbook = xlsx.readFile(archivoExcel);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    const filas = xlsx.utils.sheet_to_json(sheet, { range: 2, defval: "" });
    console.log(`📄 Filas leídas desde "${sheetName}": ${filas.length}`);

    let creados = 0;
    let actualizados = 0;
    let omitidos = 0;

    for (const fila of filas) {
      const dniLimpio = String(fila["Documento"] || "").replace(/\D/g, "");
      if (!dniLimpio) {
        omitidos++;
        continue;
      }

      const nombre = formatearNombre(fila["Nombre Completo"]);
      const existente = await User.findOne({ dni: dniLimpio });

      if (existente) {
        existente.name = nombre;
        existente.approvalStatus = "approved";
        if (!existente.email) existente.email = undefined;
        existente.points = {
          weekly: 0,
          monthly: 0,
          annual: 0,
          redeemable: 0,
          total: 0,
        };
        await existente.save();
        actualizados++;
      } else {
        const passwordHash = await bcrypt.hash(dniLimpio, 10);

        await User.create({
          name: nombre,
          dni: dniLimpio,
          email: undefined,
          password: passwordHash,
          role: "client",
          approvalStatus: "approved",
          points: {
            weekly: 0,
            monthly: 0,
            annual: 0,
            redeemable: 0,
            total: 0,
          },
        });
        creados++;
      }
    }

    console.log("==========================================");
    console.log("🎉 Importación finalizada con éxito (todos con 0 pts):");
    console.log(`   • Socios nuevos creados: ${creados}`);
    console.log(`   • Socios existentes actualizados: ${actualizados}`);
    console.log(`   • Filas omitidas sin DNI: ${omitidos}`);
    console.log("==========================================");

    process.exit(0);
  } catch (err) {
    console.error("❌ Error durante la importación:", err);
    process.exit(1);
  }
}

importarSocios();
