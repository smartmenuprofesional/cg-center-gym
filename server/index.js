require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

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

// Ruta de verificación de estado
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    mensaje: "API de CG Center Gym funcionando correctamente",
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
