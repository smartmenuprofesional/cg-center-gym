# 🏋️‍♂️ CG Center Gym — Plataforma Integral de Gestión y Comunidad

Sistema web full-stack (MERN) desarrollado para **CG Center Gym** (Av. Roca 523 · San Miguel de Tucumán). Digitaliza la gestión operativa y la experiencia social del gimnasio: portada pública dinámica, ingreso híbrido (DNI para socios / correo para staff), rutinas visuales con fotos reales de las 25 máquinas, gamificación por puntos y desafíos, control de stock, chat interno 1 a 1 con avisos urgentes, modo claro/oscuro, PWA instalable y panel de Soporte Master con auditoría y respaldos.

---

## 🛠️ Stack Tecnológico

### Frontend (`/client`)

- **React 19** + **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`) + tema dual **Oscuro / Claro** (`html.theme-light` en `index.css`)
- **Axios** (`services/api.js` con interceptor automático de token JWT `cg_token`)
- **Lucide React** (iconografía)
- **PWA** (`manifest.json` + botón instalador `InstallAppButton.jsx` para Android e iOS)

### Backend (`/server`)

- **Node.js** + **Express 5**
- **MongoDB Atlas** + **Mongoose 9**
- **JSON Web Tokens (JWT)** + **BcryptJS** (autenticación y hash de contraseñas)
- **Cloudinary** + **Multer** (subida y optimización de fotos de máquinas, perfiles, carrusel, chat y comunidad)
- **XLSX** (importación masiva de socios desde planillas Excel)

---

## 📁 Estructura Actual del Proyecto

```text
cg-center-gym/
├── README.md                             # Documentación general y guía de mantenimiento
├── client/                               # Frontend (React + Vite)
│   ├── public/                           # Assets estáticos (manifest.json, logo-cg.png, íconos PWA)
│   ├── src/
│   │   ├── components/                   # Componentes reutilizables
│   │   │   ├── AuthModal.jsx             # Modal de ingreso híbrido (DNI / correo) y solicitud de alta
│   │   │   ├── CommunityFeedPanel.jsx    # Muro social con avatares, insignias por rol, aplausos y borrado
│   │   │   ├── ConfirmModal.jsx          # Modal de confirmación reutilizable para acciones críticas
│   │   │   ├── DailyWelcomeBanner.jsx    # Banner diario de bienvenida al ingresar
│   │   │   ├── ImageLightboxModal.jsx    # Visor ampliado en pantalla completa para máquinas y fotos
│   │   │   ├── InstallAppButton.jsx      # Botón de instalación PWA (Android / instrucciones iPhone)
│   │   │   ├── MachineRoutineBuilder.jsx # Constructor visual de rutinas por grupo muscular y máquina
│   │   │   └── StaffChatPanel.jsx        # Chat privado 1 a 1 del equipo con adjuntos y pop-up urgente
│   │   ├── services/
│   │   │   └── api.js                    # Cliente Axios configurado con VITE_API_URL y Bearer token
│   │   ├── views/                        # Vistas independientes por rol
│   │   │   ├── AdminView.jsx             # Panel de Administración (Socios, Stock, Personal, Chat, Clases, Inicio, Desafíos)
│   │   │   ├── ClientView.jsx            # Panel del Socio (Rutinas, Calendario de Clases, Comunidad, Ranking, Consultas/Buzón)
│   │   │   ├── EmployeeView.jsx          # Panel de Recepción (Socios/Puntos, Stock y Rutinas según permisos, Chat)
│   │   │   ├── MaintenanceView.jsx       # Panel de Mantenimiento (Checklist diario, reportes a Admin, catálogo máquinas)
│   │   │   ├── SuperAdminView.jsx        # Consola Master (Auditoría chats/muro, respaldos de ranking, branding, clave Admin)
│   │   │   └── TrainerView.jsx           # Panel de Profesor (Rutinas con fotos, calendario e inscriptos, Chat, Consultas)
│   │   ├── App.jsx                       # Orquestador principal, portada pública, grilla semanal y enrutador por rol
│   │   ├── index.css                     # Estilos base Tailwind v4 y variables de Modo Claro (.theme-light)
│   │   └── main.jsx                      # Punto de entrada React DOM
│   └── package.json
│
└── server/                               # Backend API REST (Express + MongoDB)
    ├── config/                           # Conexión a MongoDB Atlas y configuración de Cloudinary
    ├── middlewares/                      # Middlewares de autenticación JWT (`protect`) y roles (`authorizeRoles`)
    ├── models/                           # Esquemas Mongoose (User, Machine, Routine, GymClass, Post, Message, Product, Transaction, Challenge, Feedback, SiteConfig)
    ├── routes/                           # Endpoints REST (`/api/auth`, `/catalog`, `/classes`, `/routines`, `/community`, `/ops`)
    ├── importAssets.js                   # Carga inicial de logo, fachada, 25 máquinas y clases base
    ├── importarSocios.js                 # Importación masiva de socios desde Excel (.xlsx)
    ├── updateGymOps.js                   # Configuración operativa inicial, permisos y productos
    ├── index.js                          # Punto de entrada del servidor Express (Puerto 5000)
    └── package.json
```

👥 Roles y Funcionalidades del Sistema
Rol Identificador Acceso Funcionalidades Principales
Socio / Alumno client DNI (sin puntos) Estado de cuota (vencimiento, saldo pendiente y saldo a favor), rutinas con fotos ampliables de máquinas, constructor propio de rutinas, reserva de clases en calendario mensual, ranking (semanal, mensual y anual), muro social efímero (24 hs), consultas a recepción y buzón a Administración.
Profesor trainer Correo Constructor visual de rutinas con fotos de máquinas para alumnos, gestión de rutinas activas, calendario mensual con listado de socios inscriptos por fecha, chat interno 1 a 1, muro social y respuesta a consultas.
Recepción employee Correo Aprobación/rechazo de solicitudes de ingreso, búsqueda de socios por DNI/nombre, acreditación de bonos (Historia IG / Reseña Google), registro de ventas o canjes de productos y blanqueo de clave a DNI. Habilita pestañas extra de Stock o Rutinas según permisos.
Mantenimiento maintenance Correo Checklist diario de control de sala, envío directo de reportes de mantenimiento/repuestos al chat privado de Administración, inventario visual de máquinas, chat interno y comunidad.
Administración admin Correo Control oficial del Ranking Anual (inicio desde 0 / reseteo con doble seguro por contraseña), alta y edición de socios, control de stock y tabla de puntos editable, gestión de personal con permisos granulares, chat 1 a 1 con pop-ups urgentes, clases grupales, carteles públicos ilimitados en portada, desafíos con premios y buzón de sugerencias.
Soporte Master superadmin Correo Auditoría completa del historial de chats 1 a 1 (incluidos los vaciados) y publicaciones, restauración de copias de seguridad del Ranking Anual, personalización de marca (color, textos Hero, logo, carrusel de portada) y recuperación de credenciales de Administración.
✨ Reglas de Negocio Clave
Ingreso Híbrido y Alta Rápida: Los socios ingresan con su DNI (clave inicial = DNI al ser dados de alta por Recepción/Admin, o quedan en estado pending si se registran desde la web hasta ser aprobados). El personal ingresa con correo y contraseña.

Control Oficial del Ranking Anual: Nadie acumula puntos oficiales hasta que Administración inicia la Tabla Anual con confirmación de contraseña. Tanto al iniciar como al resetear a 0, el sistema guarda automáticamente una copia de seguridad restaurable desde SuperAdminView.

Puntos, Tienda y Desafíos:

Valores configurables desde Stock & Prod. (por defecto: Reseña Google +50 pts, Historia IG +10 pts, Reserva de clase +15 pts, Post en comunidad +20 pts, además de puntos por compra de productos).

Mientras existe un desafío activo, la edición de puntajes queda bloqueada automáticamente para garantizar igualdad de condiciones hasta el cierre y coronación del ganador.

Mensajería Efímera y Chat Interno:

Las publicaciones del muro social y consultas de socios a recepción tienen ciclo de vida de 24 horas.

El equipo cuenta con un Chat 1 a 1 privado (StaffChatPanel) con opción de envío urgente en ventana emergente (isPopup).

⚙️ Instalación y Puesta en Marcha Local

1. Backend (/server)
   Bash
   cd server
   npm install
   Creá el archivo server/.env:

Fragmento de código
PORT=5000
MONGO_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/cgcentergym
JWT_SECRET=tu_clave_secreta_jwt
CLOUDINARY_CLOUD_NAME=tu_cloud_name
CLOUDINARY_API_KEY=tu_api_key
CLOUDINARY_API_SECRET=tu_api_secret
(Opcional — Scripts de inicialización de datos):

Bash
node importAssets.js # Sube logo, fachada y 25 máquinas a Cloudinary
node updateGymOps.js # Configura cuenta Admin, permisos y productos iniciales
node importarSocios.js # Importa socios desde planilla Excel (.xlsx)
Iniciar el servidor:

Bash
npm run dev 2. Frontend (/client)
Bash
cd client
npm install
Creá el archivo client/.env:

Fragmento de código
VITE_API_URL=http://localhost:5000/api
Iniciar la aplicación web:

Bash
npm run dev
🌐 Despliegue en Producción
Frontend (Vercel): Configurar Root Directory en client, Build Command npm run build, Output Directory dist y variable de entorno VITE_API_URL apuntando a la URL pública del backend (/api).

Backend (Render / Railway): Configurar Root Directory en server, Start Command npm start (node index.js) y cargar las variables de entorno del .env.
