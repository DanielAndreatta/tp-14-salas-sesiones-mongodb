const bcrypt = require("bcryptjs");
const { Usuario } = require("../modelos/usuario");

function rechazar(estado, mensaje) {
  const error = new Error(mensaje);
  error.estadoAuth = estado;
  throw error;
}

function leerCredenciales(datos) {
  if (typeof datos?.email !== "string" || typeof datos?.clave !== "string") {
    rechazar(400, "Completá email y contraseña con texto.");
  }

  const email = datos.email.trim().toLowerCase();
  const clave = datos.clave;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    rechazar(400, "Revisá el formato del email.");
  }

  if (clave.length < 12 || bcrypt.truncates(clave)) {
    rechazar(
      400,
      "La contraseña debe tener al menos 12 caracteres y no superar 72 bytes.",
    );
  }

  return { email, clave };
}

function usuarioPublico(usuario) {
  return { id: usuario.id, email: usuario.email };
}

async function registrar(datos) {
  const { email, clave } = leerCredenciales(datos);
  const claveHash = await bcrypt.hash(clave, 12);

  try {
    const usuario = await Usuario.create({ email, claveHash });
    return usuarioPublico(usuario);
  } catch (error) {
    if (error.code === 11000) {
      rechazar(
        409,
        "No se pudo registrar ese email. Usá otro o iniciá sesión.",
      );
    }
    throw error;
  }
}

async function autenticar(datos) {
  const { email, clave } = leerCredenciales(datos);
  const usuario = await Usuario.findOne({ email }).select("+claveHash");

  if (!usuario) {
    rechazar(401, "Email o contraseña incorrectos.");
  }

  const coincide = await bcrypt.compare(clave, usuario.claveHash);

  if (!coincide) {
    rechazar(401, "Email o contraseña incorrectos.");
  }

  return usuarioPublico(usuario);
}

module.exports = { registrar, autenticar };
