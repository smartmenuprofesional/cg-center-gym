# 🏋️‍♂️ CG Center Gym — Plataforma Integral de Gestión y Comunidad

Sistema web full-stack diseñado para **CG Center Gym** (Av. Roca 523 · San Miguel de Tucumán). Digitaliza la experiencia completa del gimnasio: portada pública dinámica, ingreso híbrido (DNI para socios / correo para staff), rutinas visuales con fotos reales de las máquinas, sistema de gamificación por puntos y desafíos, control de cuotas con tolerancia, caja de cantina y panel de marca blanca.

---

## 🚀 Stack Tecnológico

### Frontend (`/client`)

- **React 19** + **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Axios** (cliente HTTP con interceptor automático de token JWT `cg_token`)
- **Lucide React** (iconografía)

### Backend (`/server`)

- **Node.js** + **Express 5**
- **MongoDB** + **Mongoose 9**
- **JSON Web Tokens (JWT)** + **BcryptJS** (autenticación y encriptación)
- **Cloudinary** + **Multer** (almacenamiento y optimización de imágenes)
- **XLSX** (importación masiva de socios desde planillas Excel)

---

## 👥 Roles y Permisos del Sistema

| Rol                | Identificador | Método de Acceso     | Funcionalidades Principales                                                                                                                                                                      |
| :----------------- | :------------ | :------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Socio / Alumno** | `client`      | **DNI** (sin puntos) | Credencial digital, estado de cuota, código QR de acceso, rutinas con fotos de máquinas, constructor propio de rutinas, puntos y ranking, muro social, reserva de clases y buzón/consultas.      |
| **Profesor**       | `trainer`     | **Correo**           | Constructor visual de rutinas por grupo muscular, seguimiento de rutinas activas, listado de inscriptos por clase y mensajería con alumnos.                                                      |
| **Recepción**      | `employee`    | **Correo**           | Aprobación/rechazo de solicitudes de nuevos socios, cobro de cuotas, caja de productos y canjes por puntos, y armado de rutinas (según permiso).                                                 |
| **Mantenimiento**  | `maintenance` | **Correo**           | Canal directo de comunicación con Administración y armado de rutinas (si está habilitado).                                                                                                       |
| **Administración** | `admin`       | **Correo**           | Alta y permisos del personal, control de cuotas (al día, por vencer, vencidas con 1 a 3 clases de tolerancia), caja histórica, productos, desafíos, buzón de socios, clases y carteles públicos. |
| **Soporte Master** | `superadmin`  | **Correo**           | Panel oculto de configuración total: tema de color, logo, galería/carrusel del inicio, textos, precios de planes y recuperación de credenciales de Administración.                               |

---

## ✨ Reglas de Negocio Destacadas

- **Autenticación Híbrida y Registro Moderado:** Los socios solicitan su alta con DNI (incluye protección _honeypot_ anti-bots) y quedan en estado `pending` hasta que Recepción o Administración aprueban su ingreso.
- **Puntos y Desafíos:**
  - Pagar cuota en término: **+100 pts** | Publicar en el muro: **+20 pts** | Reservar clase: **+15 pts**.
  - Los puntos se contabilizan en 4 contadores: `weekly` (semanal), `monthly` (mensual), `annual` (anual) y `redeemable` (canjeables en cantina).
  - Mientras hay un desafío activo, la edición de puntos de productos queda bloqueada para garantizar igualdad de condiciones; al cerrar el desafío se corona al `#1` y se reinicia únicamente el período correspondiente.
- **Control de Cuotas con Tolerancia:** Permite registrar hasta **3 clases de tolerancia** para socios con cuota vencida antes de regularizar el pago.
- **Galería Dinámica en Portada:** Si hay 1 foto cargada en `heroGallery`, se muestra estática; si hay 2 o más, se activa automáticamente un carrusel cada 3 segundos.

---

## 📁 Estructura del Proyecto

```text
cg-center-gym/
├── client/                     # Aplicación React + Vite
│   ├── public/                 # Assets estáticos (logo-cg.png, etc.)
│   ├── src/
│   │   ├── components/         # PublicLanding, LoginScreen, StaffChatPanel, MachineRoutineBuilder, ImageLightboxModal
│   │   ├── context/            # AuthContext (sesión persistente en localStorage)
│   │   ├── services/           # api.js (instancia Axios + Bearer token)
│   │   ├── views/              # ClientView, TrainerView, EmployeeView, MaintenanceView, AdminView, SuperAdminView
│   │   └── App.jsx             # Enrutador principal por estado y rol
│   └── package.json
│
└── server/                     # API REST Express + MongoDB
    ├── config/                 # Conexión a MongoDB y Cloudinary
    ├── middleware/             # Verificación JWT, roles y subida Multer
    ├── models/                 # User, Machine, Routine, GymClass, Post, Message, Product, Transaction, Challenge, Feedback, SiteConfig
    ├── routes/                 # auth, catalog, classes, routines, community, ops
    ├── importAssets.js         # Carga inicial de logo, fachada, 25 máquinas y clases
    ├── importarSocios.js       # Importación masiva desde Excel (.xlsx)
    ├── updateGymOps.js         # Configuración operativa inicial y productos de cantina
    ├── index.js                # Punto de entrada del servidor
    └── package.json
```

⚙️ Instalación y Puesta en Marcha Local

1. Clonar el repositorio
   Bash
   git clone <URL_DEL_REPOSITORIO>
   cd cg-center-gym
2. Configurar el Backend (/server)
   Bash
   cd server
   npm install
   Creá un archivo .env dentro de server/ con las siguientes variables:

Fragmento de código
PORT=5000
MONGO_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/cgcentergym
JWT_SECRET=tu_clave_secreta_jwt
CLOUDINARY_CLOUD_NAME=tu_cloud_name
CLOUDINARY_API_KEY=tu_api_key
CLOUDINARY_API_SECRET=tu_api_secret
(Opcional) Scripts de inicialización de base de datos:

Bash
node importAssets.js # Sube imágenes a Cloudinary y crea máquinas/clases base
node updateGymOps.js # Crea productos de cantina, permisos y usuarios de prueba
node importarSocios.js # Importa socios desde planilla Excel
Iniciá el servidor:

Bash
npm run dev 3. Configurar el Frontend (/client)
Bash
cd ../client
npm install
Creá un archivo .env dentro de client/ apuntando a tu backend:

Fragmento de código
VITE_API_URL=http://localhost:5000/api
Iniciá la aplicación web:

Bash
npm run dev
🌐 Despliegue en Producción
Frontend (Vercel / Netlify): Configurar Root Directory en client, build command npm run build, output directory dist y variable de entorno VITE_API_URL apuntando a la URL pública de la API (/api).

Backend (Render / Railway): Configurar Root Directory en server, start command npm start (node index.js) y cargar todas las variables de entorno del .env.
