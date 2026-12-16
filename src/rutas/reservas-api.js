const express = require("express");
// Activamos la exigencia de sesión para todas las rutas de escritura de la API
const { exigirSesion } = require("../middleware/autenticacion");
const { validarReserva } = require("../middleware/reservas");
const {
  validarReemplazoReserva,
  validarActualizacionReserva,
} = require("../middleware/cambios-reservas");

function crearRouterReservasApi(controlador) {
  const router = express.Router();

  // Consultas públicas: no requieren sesión
  router.get("/", controlador.listarApi);
  router.get("/consulta", controlador.consultarApi);
  router.get("/:id", controlador.obtenerApi);

  // Escrituras protegidas: exigimos sesión antes de validar y modificar
  router.post("/", exigirSesion, validarReserva, controlador.crearApi);

  router.delete("/:id", exigirSesion, controlador.eliminarApi);

  router.put(
    "/:id",
    exigirSesion,
    validarReserva,
    validarReemplazoReserva,
    controlador.reemplazarApi,
  );

  router.patch(
    "/:id",
    exigirSesion,
    validarActualizacionReserva,
    controlador.actualizarApi,
  );

  return router;
}

module.exports = { crearRouterReservasApi };
