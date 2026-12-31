const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const subirImagenCloudinary = (fileBuffer, tipo = "avatares") => {
  return new Promise((resolve, reject) => {
    let carpetaDestino = "cg-center-gym/avatares";
    let transformacion = [
      { width: 400, height: 400, crop: "fill", gravity: "auto" },
      { quality: "auto" },
    ];

    if (tipo === "maquinas" || tipo === "machines") {
      carpetaDestino = "cg-center-gym/maquinas";
      transformacion = [{ width: 1200, crop: "limit" }, { quality: "auto" }];
    } else if (tipo === "publicidad") {
      carpetaDestino = "cg-center-gym/publicidad";
      transformacion = [{ width: 1000, crop: "limit" }, { quality: "auto" }];
    } else if (tipo === "branding") {
      carpetaDestino = "cg-center-gym/branding";
      transformacion = [{ width: 1600, crop: "limit" }, { quality: "auto" }];
    } else if (tipo === "staff_chat") {
      carpetaDestino = "cg-center-gym/staff-chat";
      transformacion = [{ width: 1200, crop: "limit" }, { quality: "auto" }];
    }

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
