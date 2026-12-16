const mongoose = require("mongoose");

const esquemaUsuario = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    claveHash: { type: String, required: true, select: false },
});

const Usuario = mongoose.model("Usuario", esquemaUsuario);

module.exports = { Usuario };