const express = require("express");
const auth = require("../controladores/auth");

function crearRouterAuth() {
  const router = express.Router();
  router.get("/registro", auth.mostrarRegistro);
  router.get("/login", auth.mostrarLogin);
  router.post("/registro", auth.registrar);
  router.post("/login", auth.ingresar);
  // Cierre de sesión por POST en la web
  router.post("/salir", auth.salir);
  router.use(auth.manejarErrorAuth);
  return router;
}

function crearRouterAuthApi() {
  const router = express.Router();
  router.get("/sesion", auth.verSesion);
  router.post("/registro", auth.registrar);
  router.post("/login", auth.ingresar);
  // Cierre de sesión por POST en la API
  router.post("/salir", auth.salir);
  router.use(auth.manejarErrorAuth);
  return router;
}

module.exports = { crearRouterAuth, crearRouterAuthApi };
