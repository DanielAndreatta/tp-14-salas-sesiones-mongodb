// Exige una sesión activa antes de permitir escrituras o formularios de escritura
function exigirSesion(req, res, next) {
  if (req.session.usuario) return next();
  if (req.originalUrl.startsWith("/api/")) {
    return res
      .status(401)
      .json({ error: "Iniciá sesión para modificar datos." });
  }
  return res.redirect(303, "/auth/login");
}

module.exports = { exigirSesion };
