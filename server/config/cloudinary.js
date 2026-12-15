const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const subirImagenCloudinary = (fileBuffer, tipo = "avatares") => {
  return new Promise((resolve, reject) => {
    const carpetaDestino =
      tipo === "maquinas" || tipo === "machines"
        ? "cg-center-gym/maquinas"
        : tipo === "publicidad"
          ? "cg-center-gym/publicidad"
          : "cg-center-gym/avatares";

    const transformacion =
      tipo === "maquinas" || tipo === "machines"
        ? [{ width: 1200, crop: "limit" }, { quality: "auto" }]
        : tipo === "publicidad"
          ? [{ width: 1000, crop: "limit" }, { quality: "auto" }]
          : [
              { width: 400, height: 400, crop: "fill", gravity: "auto" },
              { quality: "auto" },
            ];

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: carpetaDestino,
        resource_type: "image",
        format: "webp",
        transformation: transformacion,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );

    stream.end(fileBuffer);
  });
};

module.exports = { cloudinary, subirImagenCloudinary };
