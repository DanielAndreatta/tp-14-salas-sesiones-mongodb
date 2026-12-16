const express = require("express");
// Importamos el middleware de autenticación
const { exigirSesion } = require("../middleware/autenticacion");
const {
  prepararAreaReservas,
  validarReserva,
} = require("../middleware/reservas");

function crearRouterReservas(controladorReservas) {
  const router = express.Router();

  router.use(prepararAreaReservas);

  router.get("/", controladorReservas.listar);
  router.get("/nueva", exigirSesion, controladorReservas.mostrarFormulario);
  router.get("/:id/editar", exigirSesion, controladorReservas.mostrarEdicion);
  router.post("/:id/editar", exigirSesion, controladorReservas.guardarEdicion);
  router.get(
    "/:id/estado",
    exigirSesion,
    controladorReservas.mostrarCambioEstado,
  );
  router.post(
    "/:id/estado",
    exigirSesion,
    controladorReservas.guardarCambioEstado,
  );
  router.get(
    "/:id/eliminar",
    exigirSesion,
    controladorReservas.mostrarEliminacion,
  );
  router.post("/:id/eliminar", exigirSesion, controladorReservas.eliminarWeb);
  router.get("/:id", controladorReservas.mostrarDetalle);

  router.post("/", exigirSesion, validarReserva, controladorReservas.crear);

  return router;
}

module.exports = { crearRouterReservas };
