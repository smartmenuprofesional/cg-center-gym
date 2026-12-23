require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const connectDB = require("./config/db");
const { subirImagenCloudinary } = require("./config/cloudinary");

const authRoutes = require("./routes/authRoutes");
const classRoutes = require("./routes/classRoutes");
const routineRoutes = require("./routes/routineRoutes");
const communityRoutes = require("./routes/communityRoutes");
const catalogRoutes = require("./routes/catalogRoutes");
const opsRoutes = require("./routes/opsRoutes");

const app = express();

// Conectar a MongoDB Atlas
connectDB();

// Middlewares
app.use(
  cors({
    origin: [
      "https://cgcentergym.com.ar",
      "https://www.cgcentergym.com.ar",
      "https://cg-center-gym.smartmenuprofesional-8af.workers.dev",
    ],
    maxAge: 86400,
  }),
);
app.use(express.json());

// Rutas principales de la API
app.use("/api/auth", authRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/routines", routineRoutes);
app.use("/api/community", communityRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/ops", opsRoutes);

// Multer en memoria (soporta fotos de hasta 10MB incluyendo HEIC de iPhone)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Ruta de verificación de estado
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    mensaje: "API de CG Center Gym funcionando correctamente",
  });
});

// Ruta general de subida de imágenes (tipo: 'avatares' o 'maquinas')
app.post("/api/upload/:tipo", upload.single("imagen"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No se envió ninguna imagen" });
    }

    const { tipo } = req.params;
    if (tipo !== "avatares" && tipo !== "maquinas") {
      return res
        .status(400)
        .json({ error: "Tipo inválido. Usá avatares o maquinas" });
    }

    const resultado = await subirImagenCloudinary(req.file.buffer, tipo);

    res.json({
      ok: true,
      url: resultado.secure_url,
      public_id: resultado.public_id,
    });
  } catch (error) {
    console.error("Error al subir imagen:", error);
    res.status(500).json({ error: "Error al procesar y subir la imagen" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
