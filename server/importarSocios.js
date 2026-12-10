require("dotenv").config();
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const xlsx = require("xlsx");
const User = require("./models/User");

// Convierte "CARRIZO GUSTAVO" -> "Carrizo Gustavo"
function formatearNombre(texto) {
  if (!texto) return "Socio CG Center";
  return String(texto)
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

// Convierte fechas de Excel (serial numérico o "DD/MM/YYYY") a objeto Date válido
function parsearFechaExcel(valor) {
  if (!valor) return null;

  if (typeof valor === "number") {
    const utcDays = Math.floor(valor - 25569);
    const fecha = new Date(utcDays * 86400 * 1000);
    fecha.setHours(23, 59, 59, 999);
    return isNaN(fecha.getTime()) ? null : fecha;
  }

  const soloFecha = String(valor).trim().split(" ")[0];
  const partes = soloFecha.split("/");
  if (partes.length === 3) {
    const dia = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10) - 1;
    const anio = parseInt(partes[2], 10);
    const fecha = new Date(anio, mes, dia, 23, 59, 59, 999);
    return isNaN(fecha.getTime()) ? null : fecha;
  }

  const fallback = new Date(valor);
  return isNaN(fallback.getTime()) ? null : fallback;
}

async function importarSocios() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("Falta MONGO_URI en el archivo server/.env");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Conectado a MongoDB Atlas");

    // Limpiar emails nulos previos y asegurar índice sparse
    await User.updateMany({ email: null }, { $unset: { email: "" } });
    await User.collection.dropIndex("email_1").catch(() => {});
    await User.collection.createIndex(
      { email: 1 },
      { unique: true, sparse: true },
    );
    console.log("🔧 Índice de email sparse verificado en MongoDB");

    const archivoExcel = path.join(__dirname, "activos diciembre.xlsx");
    const workbook = xlsx.readFile(archivoExcel);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    const filas = xlsx.utils.sheet_to_json(sheet, { range: 2, defval: "" });
    console.log(`📄 Filas leídas desde "${sheetName}": ${filas.length}`);

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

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
      const plan = String(fila["Plan"] || "Pase Libre Mensual").trim();
      const vencimiento = parsearFechaExcel(fila["Vencimiento Actual"]);

      // En User.js, membership.status usa "active" o "due"
      let estadoCuota = "active";
      if (vencimiento && vencimiento < hoy) {
        estadoCuota = "due";
      }

      const existente = await User.findOne({ dni: dniLimpio });

      if (existente) {
        existente.name = nombre;
        existente.approvalStatus = "approved";
        if (!existente.email) existente.email = undefined;
        existente.membership = {
          plan,
          status: estadoCuota,
          dueDate: vencimiento || existente.membership?.dueDate || null,
          graceClassesUsed:
            estadoCuota === "active"
              ? 0
              : existente.membership?.graceClassesUsed || 0,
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
          membership: {
            plan,
            status: estadoCuota,
            dueDate: vencimiento || null,
            graceClassesUsed: 0,
          },
        });
        creados++;
      }
    }

    console.log("==========================================");
    console.log("🎉 Importación finalizada con éxito:");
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
