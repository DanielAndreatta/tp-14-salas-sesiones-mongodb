const mongoose = require("mongoose");
const Reserva = require("../modelos/reserva");

function representarReserva(documento) {
  return {
    id: documento._id.toString(),
    estudiante: documento.estudiante,
    email: documento.email,
    sala: documento.sala,
    fecha: documento.fecha,
    turno: documento.turno,
    personas: documento.personas,
    estado: documento.estado,
  };
}

// Validación del ObjectID
function comprobarId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    const error = new Error("Identificador inválido");
    error.codigo = "ID_INVALIDO";
    throw error;
  }
}

function escaparTexto(texto) {
  const especiales = "\\^$.*+?()[]{}|";
  let literal = "";
  for (const caracter of texto) {
    if (especiales.includes(caracter)) literal += "\\";
    literal += caracter;
  }
  return literal;
}

function crearServicioReservasMongo() {
  // --- Funciones previas (Listar, Contar, Obtener, Crear) ---
  async function listar(sala) {
    const filtro = {};
    if (sala !== undefined) {
      if (typeof sala !== "string" || !sala.trim()) {
        const error = new Error("Filtro de sala inválido");
        error.codigo = "FILTRO_INVALIDO";
        throw error;
      }
      filtro.sala = sala.trim();
    }
    const documentos = await Reserva.find(filtro).lean();
    return documentos.map(representarReserva);
  }

  async function contar() {
    return await Reserva.countDocuments();
  }

  async function obtenerPorId(id) {
    comprobarId(id);
    const documento = await Reserva.findById(id).lean();
    return documento ? representarReserva(documento) : null;
  }

  async function crear(datos) {
    // Mongoose se encarga de aplicar el default "pendiente" al estado
    const documento = await Reserva.create({
      estudiante: datos.estudiante,
      email: datos.email,
      sala: datos.sala,
      fecha: datos.fecha,
      turno: datos.turno,
      personas: datos.personas,
    });
    return representarReserva(documento);
  }

  // NUEVAS FUNCIONES TP09

  async function reemplazar(id, datos) {
    comprobarId(id);

    // PUT exige los 7 campos editables.
    const reemplazo = {
      estudiante: datos.estudiante,
      email: datos.email,
      sala: datos.sala,
      fecha: datos.fecha,
      turno: datos.turno,
      personas: datos.personas,
      estado: datos.estado,
    };

    const documento = await Reserva.findOneAndReplace({ _id: id }, reemplazo, {
      runValidators: true,
      returnDocument: "after",
      upsert: false,
    });
    return documento ? representarReserva(documento) : null;
  }

  async function actualizar(id, datos) {
    comprobarId(id);

    const cambios = {};
    // PATCH admite cambiar solo "personas" o "estado" en este TP
    for (const campo of ["personas", "estado"]) {
      if (Object.hasOwn(datos, campo)) {
        cambios[campo] = datos[campo];
      }
    }

    if (Object.keys(cambios).length === 0) {
      const error = new Error("Actualización vacía");
      error.codigo = "ENTRADA_INVALIDA";
      throw error;
    }

    const documento = await Reserva.findOneAndUpdate(
      { _id: id },
      { $set: cambios },
      { runValidators: true, returnDocument: "after", upsert: false },
    );
    return documento ? representarReserva(documento) : null;
  }

  async function eliminar(id) {
    comprobarId(id);
    const resultado = await Reserva.deleteOne({ _id: id });
    return resultado.deletedCount === 1; // true si borró algo, false si no
  }

  async function consultar(sala, orden, pagina, limite) {
    const filtro = {};
    if (sala !== undefined) {
      filtro.sala = sala.trim();
    }

    let ordenMongo = { estudiante: 1, _id: 1 };
    if (orden === "personas-asc") {
      ordenMongo = { personas: 1, _id: 1 };
    } else if (orden === "personas-desc") {
      ordenMongo = { personas: -1, _id: 1 };
    }

    // Cálculos de paginación
    const salto = (pagina - 1) * limite;

    // Contamos el total ANTES de aplicar limit/skip
    const total = await Reserva.countDocuments(filtro);
    const paginas = Math.ceil(total / limite);

    // Agregamos skip y limit a la cadena de consulta
    // Agregamos select para pedir solo los campos públicos y el _id (necesario para el mapeo)
    const documentos = await Reserva.find(filtro)
      .select("estudiante email sala fecha turno personas estado _id") // <-- Línea nueva
      .sort(ordenMongo)
      .skip(salto)
      .limit(limite)
      .lean();

    // Armamos el nuevo formato de respuesta
    return {
      datos: documentos.map(representarReserva),
      pagina: pagina,
      limite: limite,
      total: total,
      paginas: paginas,
    };
  }

  async function buscar(criterios) {
    const filtro = {};

    // 1. Fragmento de nombre (ignorando mayúsculas)
    if (criterios.q !== "") {
      filtro.estudiante = { $regex: escaparTexto(criterios.q), $options: "i" };
    }

    // 2. Filtro exacto por sala
    if (criterios.sala !== "") {
      filtro.sala = criterios.sala;
    }

    // 3. Ordenamiento (desempatando siempre con _id)
    let ordenMongo = { estudiante: 1, _id: 1 };
    if (criterios.orden === "personas-asc") {
      ordenMongo = { personas: 1, _id: 1 };
    }
    if (criterios.orden === "personas-desc") {
      ordenMongo = { personas: -1, _id: 1 };
    }

    // 4. Paginación y conteo
    const total = await Reserva.countDocuments(filtro);
    const salto = (criterios.pagina - 1) * criterios.limite;

    const documentos = await Reserva.find(filtro)
      .sort(ordenMongo)
      .skip(salto)
      .limit(criterios.limite)
      .lean();

    // 5. Retornamos el objeto completo con los metadatos
    return {
      datos: documentos.map(representarReserva),
      pagina: criterios.pagina,
      limite: criterios.limite,
      total,
      paginas: Math.ceil(total / criterios.limite),
    };
  }

  return {
    listar,
    contar,
    obtenerPorId,
    crear,
    reemplazar,
    actualizar,
    eliminar,
    consultar,
    buscar,
  };
}

module.exports = { crearServicioReservasMongo };
