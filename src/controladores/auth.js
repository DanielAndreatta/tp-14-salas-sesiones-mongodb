const usuarios = require("../servicios/usuarios");

function esApi(req) {
    return req.baseUrl === "/api/auth";
}

function mostrarRegistro(req, res) {
    res.render("auth/registro", { titulo: "Crear cuenta", error: "", email: "" });
}

async function registrar(req, res) {
    const usuario = await usuarios.registrar(req.body);
    if (esApi(req)) return res.status(201).json({ usuario });
    res
        .status(201)
        .render("auth/registrado", {
            titulo: "Cuenta creada",
            email: usuario.email,
        });
}

function manejarErrorAuth(error, req, res, next) {
    if (!error.estadoAuth) return next(error);
    if (esApi(req)) {
        return res.status(error.estadoAuth).json({ error: error.message });
    }
    const email = typeof req.body?.email === "string" ? req.body.email : "";
    res.status(error.estadoAuth).render("auth/registro", {
        titulo: "Crear cuenta",
        error: error.message,
        email,
    });
}

module.exports = { mostrarRegistro, registrar, manejarErrorAuth };