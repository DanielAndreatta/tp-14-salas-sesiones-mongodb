# Trabajo Práctico 14 - Autenticación, sesiones y protección de escrituras desde la web y la API

## 1. Preparación, Continuidad con TP 13 y Entorno

Este proyecto parte directamente de la base funcional del **Trabajo Práctico 13** (conservando los campos del modelo, vistas EJS, el CRUD completo, la búsqueda literal `q` con escape de expresiones regulares, el filtro exacto por `sala`, el ordenamiento con desempate por `_id` y la paginación).

Sobre esa base, el **TP 14** incorpora registro de usuarios, inicio y cierre de sesión persistente en MongoDB mediante cookies `HttpOnly`, actualización dinámica de vistas según el estado de sesión y protección de operaciones de escritura sobre reservas, compartiendo servicios entre la Web y la API.

* **Node.js**: >= 22.13.0
* **Dependencias principales**: `bcryptjs` (hash con costo 12), `express-session` y `connect-mongo` (reutilizando el cliente de Mongoose ya conectado).
* **Base de Datos**: MongoDB Atlas, clúster gratuito Free (M0).
  * **Base**: `reservas_salas_u14` (sin semilla destructiva en el arranque; la conexión y los índices se preparan antes de abrir el puerto).
  * **Colecciones**: `reservas` (continuidad TP 13), `usuarios` (índice único en `email`) y `sesiones` (gestionada por `connect-mongo`).

### Configuración privada (`.env.example` y `.env`)
El repositorio incluye `.env.example` únicamente con marcadores no sensibles y mantiene `.env` fuera del control de versiones mediante `.gitignore`. Variables requeridas:
* `PORT`: Puerto de escucha (ej. `3000`).
* `NODE_ENV`: Entorno de ejecución (`development` o `production`; activa `secure` en la cookie cuando corresponde).
* `MONGODB_URI`: Cadena de conexión a MongoDB Atlas apuntando a la base `reservas_salas_u14` (marcador de ejemplo en `.env.example`).
* `SESSION_SECRET`: Vacío en `.env.example`. En `.env` local debe completarse con una clave aleatoria de al menos 32 caracteres.

### Instalación, verificación y arranque reproducible
1. **Instalar dependencias exactas**:
   ```bash
   npm ci
   ```
2. **Preparar variables de entorno**:
   Copiar `.env.example` a `.env` y completar `MONGODB_URI` (apuntando a `reservas_salas_u14`) y `SESSION_SECRET`.
3. **Ejecutar controles de código (lint/formato)**:
   ```bash
   npm run check
   ```
4. **Comprobar conexión a MongoDB Atlas**:
   ```bash
   node --env-file=.env scripts/comprobar-conexion.js
   ```
5. **Iniciar la aplicación**:
   ```bash
   npm run start:local
   ```
   *(Equivalente a `node --env-file=.env src/index.js`)*

---

## 2. Contratos y Rutas Compartidas

La aplicación expone endpoints para Web y API que comparten la validación de credenciales, el almacenamiento de usuarios y la sesión en MongoDB mediante la cookie `reservas.sid` (1 hora, `HttpOnly`, `SameSite: "lax"`, `secure` en producción):

### Autenticación (`/auth` y `/api/auth`)
* **Registro**: `GET /auth/registro` (Web) | `POST /auth/registro` y `POST /api/auth/registro`. Requiere `email` válido (único, normalizado con `trim` y minúsculas) y `clave` de entre 12 caracteres y 72 bytes (sin recortar espacios). Responde `201` sin iniciar sesión automáticamente.
* **Ingreso (Login)**: `GET /auth/login` (Web) | `POST /auth/login` y `POST /api/auth/login`. Verifica credenciales con `bcrypt.compare`, regenera el ID de sesión (`req.session.regenerate`), guarda únicamente `{ id, email }` y espera `req.session.save` antes de emitir la cookie `reservas.sid`.
* **Consulta de sesión**: `GET /api/auth/sesion` devuelve `200` con `{ usuario }` si hay sesión activa o `401` si no la hay. En la Web, `res.locals.usuario` actualiza el encabezado dinámicamente con cabecera `Cache-Control: no-store`.
* **Salida (Logout)**: `POST /auth/salir` y `POST /api/auth/salir`. Destruye el documento en `sesiones` (`req.session.destroy`) y limpia la cookie `reservas.sid` (`res.clearCookie`), conservando la cuenta en `usuarios`.

### Protección de Reservas (`/reservas` y `/api/reservas`)
* **Lecturas públicas**: `GET /reservas`, `GET /reservas/:id`, `GET /api/reservas`, `GET /api/reservas/consulta` y `GET /api/reservas/:id` siguen accesibles sin sesión (manteniendo todos los criterios `q`, `sala`, `orden`, `pagina` y `limite` del TP 13).
* **Escrituras protegidas (`exigirSesion`)**:
  * **Web**: `GET/POST /reservas/nueva`, `GET/POST /reservas/:id/editar`, `GET/POST /reservas/:id/estado` y `GET/POST /reservas/:id/eliminar` ejecutan `exigirSesion` antes de los controladores y redirigen con `303` a `/auth/login` si no hay sesión. Los enlaces de escritura se ocultan en las vistas cuando `usuario` es `null`.
  * **API**: `POST /api/reservas`, `PUT /api/reservas/:id`, `PATCH /api/reservas/:id` y `DELETE /api/reservas/:id` ejecutan `exigirSesion` antes de las validaciones y responden `401` JSON si no hay sesión activa.

---

## 3. Aspectos Conceptuales de Seguridad y Sesión

* **Colecciones `usuarios` vs. `sesiones`**: En `usuarios` se persiste de forma permanente solo el `email` normalizado y `claveHash` (oculto por defecto con `select: false`; nunca se guarda la contraseña en texto plano). En `sesiones` se guardan los registros temporales de cada sesión vigente con su expiración y los datos públicos del usuario (`{ id, email }`).
* **Verificación con `bcrypt.compare`**: No se comparan dos hashes nuevos porque `bcrypt` genera una *sal* (*salt*) aleatoria distinta en cada ejecución; `bcrypt.compare` extrae la sal del hash guardado y comprueba si corresponde a la contraseña ingresada.
* **Cookie `reservas.sid`**: Solo transporta el identificador firmado de la sesión (sin contraseñas ni datos sensibles) y está protegida con `httpOnly: true` y `sameSite: "lax"`.
* **Separación de registro e ingreso e invalidación al salir**: Crear una cuenta no inicia sesión automáticamente para mantener desacoplada el alta de la emisión de credenciales; al cerrar sesión se elimina únicamente el registro temporal en `sesiones` y la cookie del cliente, dejando intacta la cuenta en `usuarios`.

---

## 4. Procedimiento Reproducible de Prueba: Rechazo sin Modificación y Cookies Independientes

Para comprobar de forma reproducible que las sesiones de **Navegador** y **Postman** son independientes y que los rechazos no alteran MongoDB:

1. **Verificar estado inicial (lectura pública)**: Ejecutar `GET /api/reservas/consulta` (o abrir `GET /reservas`) y anotar la cantidad total de reservas (`total`).
2. **Cookies independientes**: Iniciar sesión en el **navegador** con un usuario ficticio (ej. `usuario@ejemplo.com`). Comprobar que el navegador muestra el email en el encabezado, mientras que en **Postman** (sin haber hecho login allí) `GET /api/auth/sesion` sigue devolviendo `401` porque cada cliente almacena su propia cookie `reservas.sid`.
3. **Intentos sin sesión en Postman**: Enviar `POST /api/reservas`, `PUT /api/reservas/:id`, `PATCH /api/reservas/:id` y `DELETE /api/reservas/:id` sin cookie. Verificar respuesta `401 Unauthorized` en JSON.
4. **Intentos sin sesión en Navegador (ventana de incógnito)**: Acceder a `GET /reservas/nueva` (o enviar un `POST` sin cookie). Verificar redirección `303` hacia `/auth/login` sin guardado ni replay automático del formulario.
5. **Confirmar ausencia de efectos**: Repetir `GET /api/reservas/consulta` y comprobar que el `total` y el contenido de las reservas existentes permanecen idénticos.

---

## 5. Matriz de Pruebas Ejecutadas

*(Todas las pruebas se documentan con datos ficticios, sin exponer contraseñas, hashes, cookies ni secretos.)*

| Caso de Prueba | Canal (Web / Postman) | Resultado Esperado | Resultado Observado |
| :--- | :--- | :--- | :--- |
| **Registro Válido** | Web (`/auth/registro`) y Postman (`POST /api/auth/registro`) | `201 Created`, cuenta guardada en `usuarios` con `claveHash`, sin iniciar sesión. | `201 Created`. Usuario creado con `claveHash` oculto; no se emitió cookie de sesión. |
| **Registro Duplicado** | Postman (`POST /api/auth/registro` con mayúsculas/espacios) | `409 Conflict` por índice único en `email`. | `409 Conflict`. No se duplicó el documento en `usuarios`. |
| **Clave Inválida** | Web y Postman (< 12 caracteres o > 72 bytes) | `400 Bad Request`, sin guardar en BD y sin repoblar clave en el form. | `400 Bad Request` con mensaje de validación; el formulario web no repuso la clave. |
| **Login Fallido** | Web y Postman (email válido + clave incorrecta) | `401 Unauthorized` genérico, sin cookie. | `401 Unauthorized` (`"Email o contraseña incorrectos."`), sin emitir `reservas.sid`. |
| **Login Exitoso** | Web y Postman (credenciales válidas) | Regenera sesión, guarda en `sesiones`, envía `reservas.sid`; Web `303` a `/reservas`, API `200`. | Web redirigió `303` a `/reservas` mostrando el email; API retornó `200` con `{ id, email }`. |
| **Cookies Independientes** | Navegador con sesión + Postman sin sesión | Navegador autenticado (`200` / encabezado con email); Postman sin sesión (`401`). | Confirmado: las cookies de navegador y Postman operan de forma independiente. |
| **Persistencia tras Reinicio** | Web y Postman tras reiniciar Node (mismo `SESSION_SECRET` y BD) | La sesión activa sigue vigente desde MongoDB. | Tras reiniciar Node, la sesión continuó activa sin requerir nuevo login. |
| **Lecturas sin Sesión** | Navegador (incógnito) y Postman sin cookie | `200 OK` en listados, filtros `q`/`sala`, orden, paginación y detalle; enlaces de escritura ocultos en Web. | `200 OK` en `GET /reservas` y `GET /api/reservas/consulta`; botones de escritura ocultos sin sesión. |
| **Escrituras sin Sesión (Rechazo)** | Navegador (incógnito) y Postman sin cookie | Web `303` a `/auth/login`; API `401 JSON`; sin cambios en MongoDB. | Web redirigió `303` a `/auth/login`; Postman recibió `401` en `POST`/`PUT`/`PATCH`/`DELETE`. Total sin cambios. |
| **Escrituras y Errores con Sesión** | Navegador y Postman con cookie activa | Alta/edición/estado/baja permitidas; `400` con datos inválidos y `404` con ID inexistente. | Operaciones exitosas (`201`/`200`/`303`). Se respetaron las validaciones `400` y `404`. |
| **Cierre de Sesión** | Web (`POST /auth/salir`) y Postman (`POST /api/auth/salir`) | Destruye sesión en `sesiones` y limpia `reservas.sid`; Web `303` a login, API `204` vacío y luego `401` en `/sesion`. | Web redirigió `303` a `/auth/login`; Postman recibió `204` y `401` al consultar `GET /api/auth/sesion`. La cuenta permaneció en `usuarios`. |