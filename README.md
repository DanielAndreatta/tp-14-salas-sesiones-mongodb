# Trabajo Práctico 14 - Autenticación, sesiones y protección de escrituras desde la web y la API

## 1. Preparación y Entorno
Este proyecto incorpora registro de usuarios, inicio y cierre de sesión persistente en MongoDB mediante cookies `HttpOnly`, actualización dinámica de vistas según el estado de sesión y protección de operaciones de escritura sobre reservas, compartiendo servicios entre la Web y la API.
- **Node.js**: >= 22.13.0
- **Dependencias principales**: `bcryptjs` (hash con costo 12), `express-session` y `connect-mongo`.
- **Base de Datos**: MongoDB Atlas, clúster gratuito Free (M0). Colecciones: `reservas`, `usuarios` (índice único en `email`) y `sesiones`. Base: `reservas_salas_u14`.
- **Ejecución**: Copiar `.env.example` a `.env`, configurar la URI real de MongoDB y un `SESSION_SECRET` aleatorio de al menos 32 caracteres, y ejecutar `npm run start:local` (o `node --env-file=.env src/index.js`).

## 2. Contratos y Rutas Compartidas
La aplicación expone endpoints para Web y API que comparten la validación de credenciales, el almacenamiento de usuarios y la sesión en MongoDB mediante la cookie `reservas.sid` (1 hora, `HttpOnly`, `SameSite: "lax"`, `secure` en producción):

### Autenticación (`/auth` y `/api/auth`)
- **Registro**: `GET /auth/registro` (Web) | `POST /auth/registro` y `POST /api/auth/registro`. Requiere `email` válido (único, normalizado) y `clave` de entre 12 caracteres y 72 bytes. Responde `201` sin iniciar sesión automáticamente.
- **Ingreso (Login)**: `GET /auth/login` (Web) | `POST /auth/login` y `POST /api/auth/login`. Verifica credenciales con `bcrypt.compare`, regenera el ID de sesión (`req.session.regenerate`), guarda `{ id, email }` y emite la cookie `reservas.sid`.
- **Consulta de sesión**: `GET /api/auth/sesion` devuelve `200` con `{ usuario }` si hay sesión activa o `401` si no la hay. En la Web, `res.locals.usuario` actualiza el encabezado dinámicamente.
- **Salida (Logout)**: `POST /auth/salir` y `POST /api/auth/salir`. Destruye el documento en `sesiones` (`req.session.destroy`) y limpia la cookie `reservas.sid` (`res.clearCookie`), conservando la cuenta en `usuarios`.

### Protección de Reservas (`/reservas` y `/api/reservas`)
- **Lecturas públicas**: `GET /reservas`, `GET /reservas/:id`, `GET /api/reservas`, `GET /api/reservas/consulta` y `GET /api/reservas/:id` siguen accesibles sin sesión.
- **Escrituras protegidas (`exigirSesion`)**:
  - **Web**: `GET/POST /reservas/nueva`, `GET/POST /reservas/:id/editar`, `GET/POST /reservas/:id/estado` y `GET/POST /reservas/:id/eliminar` redirigen con `303` a `/auth/login` si no hay sesión. Los enlaces de escritura se ocultan en las vistas cuando `usuario` es `null`.
  - **API**: `POST /api/reservas`, `PUT /api/reservas/:id`, `PATCH /api/reservas/:id` y `DELETE /api/reservas/:id` responden `401` JSON si no hay sesión activa.

## 3. Aspectos Conceptuales de Seguridad y Sesión
- **Colecciones `usuarios` vs. `sesiones`**: En `usuarios` se persiste de forma permanente solo el `email` normalizado y `claveHash` (nunca la contraseña en texto plano). En `sesiones` se guardan los registros temporales de cada sesión vigente con su expiración y los datos públicos del usuario (`{ id, email }`).
- **Verificación con `bcrypt.compare`**: No se comparan dos hashes nuevos porque `bcrypt` genera una *sal* (*salt*) aleatoria distinta en cada ejecución; `bcrypt.compare` extrae la sal del hash guardado y comprueba si corresponde a la contraseña ingresada.
- **Cookie `reservas.sid`**: Solo transporta el identificador firmado de la sesión (sin contraseñas ni datos sensibles) y está protegida con `httpOnly: true` y `sameSite: "lax"`.
- **Separación de registro e ingreso e invalidación al salir**: Crear una cuenta no inicia sesión automáticamente para mantener desacoplada el alta de la emisión de credenciales; al cerrar sesión se elimina únicamente el registro temporal en `sesiones` y la cookie del navegador, dejando intacta la cuenta en `usuarios`.

## 4. Matriz de Pruebas Ejecutadas

| Caso de Prueba | Datos / Acción | Resultado Observado (API y Web) |
| :--- | :--- | :--- |
| **Registro Válido** | Email nuevo + clave de 12+ caracteres | 201 Created. Usuario guardado con `claveHash` en `usuarios`, sin iniciar sesión automáticamente. |
| **Registro Duplicado** | Email ya registrado (incluso con mayúsculas/espacios) | 409 Conflict por restricción de índice único en `email`. |
| **Clave Inválida** | Clave menor a 12 caracteres o mayor a 72 bytes | 400 Bad Request indicando las reglas de longitud/bytes, sin guardar en BD. |
| **Login Fallido** | Email válido + contraseña incorrecta (12+ caracteres) | 401 Unauthorized con mensaje genérico (`"Email o contraseña incorrectos."`), sin emitir cookie. |
| **Login Exitoso** | Credenciales válidas | Regenera sesión, guarda en `sesiones` y envía cookie `reservas.sid`. Web redirige `303` a `/reservas`; API retorna `200`. |
| **Estado de Sesión** | Recarga en Web / `GET /api/auth/sesion` con cookie | Web muestra el email y botón de salir en el encabezado; API retorna `200` con `{ id, email }` (sin `claveHash`). |
| **Persistencia tras Reinicio** | Reinicio de Node manteniendo `SESSION_SECRET` y BD | La sesión activa se recupera desde MongoDB sin requerir un nuevo login. |
| **Lecturas sin Sesión** | `GET /reservas` y `GET /api/reservas/consulta` sin cookie | 200 OK. Listados, filtros y detalle funcionan normalmente; enlaces de escritura ocultos en vistas. |
| **Escrituras sin Sesión** | `GET /reservas/nueva` / `POST`, `PUT`, `PATCH`, `DELETE` sin cookie | Web redirige `303` a `/auth/login`; API retorna `401 Unauthorized`. No se modifican datos en MongoDB. |
| **Escrituras con Sesión** | Alta, edición, cambio de estado y baja con cookie activa | Operaciones permitidas (`201`/`200`/`303`). Se mantienen validaciones `400` y `404` ante datos o IDs inválidos. |
| **Cierre de Sesión** | `POST /auth/salir` / `POST /api/auth/salir` | Destruye sesión en BD y limpia `reservas.sid`. Web redirige `303` a login; API retorna `204` y `401` al consultar `/sesion`. |