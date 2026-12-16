const express = require("express");
const auth = require("../controladores/auth");

function crearRouterAuth() {
    const router = express.Router();
    router.get("/registro", auth.mostrarRegistro);
    router.post("/registro", auth.registrar);
    router.use(auth.manejarErrorAuth);
    return router;
}

function crearRouterAuthApi() {
    const router = express.Router();
    router.post("/registro", auth.registrar);
    router.use(auth.manejarErrorAuth);
    return router;
}

module.exports = { crearRouterAuth, crearRouterAuthApi };