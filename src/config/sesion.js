const session = require("express-session");
const MongoStore = require("connect-mongo");
const mongoose = require("mongoose");

const nombreCookie = "reservas.sid";
const opcionesCookie = {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
};

function crearSesion() {
    const secreto = process.env.SESSION_SECRET;
    if (!secreto || secreto.length < 32) {
        throw new Error(
            "Configurá SESSION_SECRET con un valor aleatorio de al menos 32 caracteres.",
        );
    }

    const almacen = MongoStore.create({
        client: mongoose.connection.getClient(),
        collectionName: "sesiones",
    });

    almacen.on("error", (error) => {
        console.error("Error del almacén de sesiones:", error.name);
    });

    return session({
        name: nombreCookie,
        secret: secreto,
        store: almacen,
        resave: false,
        saveUninitialized: false,
        cookie: { ...opcionesCookie, maxAge: 60 * 60 * 1000 },
    });
}

module.exports = { crearSesion, nombreCookie, opcionesCookie };