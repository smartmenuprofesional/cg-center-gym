const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verifica que el usuario envíe un token JWT válido
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ error: "No autorizado. Falta el token de acceso." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res
        .status(401)
        .json({ error: "Usuario no encontrado o token inválido." });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: "Sesión expirada o token inválido." });
  }
};

// Restringe el acceso según el rol (ej: authorizeRoles('admin', 'trainer'))
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Acceso denegado. Se requiere rol: ${roles.join(" o ")}.`,
      });
    }
    next();
  };
};

module.exports = { protect, authorizeRoles };
