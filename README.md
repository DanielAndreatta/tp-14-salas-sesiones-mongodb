# Trabajo Práctico 13 - Buscar y consultar reservas desde la web y la API

## 1. Preparación y Entorno
Este proyecto implementa un motor de búsqueda unificado para la API y la Web, permitiendo filtrado, ordenamiento y paginación compartiendo un mismo servicio.
- **Node.js**: >= 22.13.0
- **Base de Datos**: MongoDB Atlas, clúster gratuito Free (M0). Colección: `reservas`. Base: `reservas_salas_u13`.
- **Ejecución**: Copiar `.env.example` a `.env`, configurar la URI real de MongoDB y ejecutar `node --env-file=.env src/index.js`.

## 2. Contratos y Rutas Compartidas
La aplicación expone dos puntos de entrada que comparten el mismo validador de criterios y el mismo servicio de base de datos (`buscar`):
- **Web**: `GET /reservas` (Renderiza vistas HTML y preserva parámetros en la URL).
- **API**: `GET /api/reservas/consulta` (Devuelve un objeto JSON paginado con metadatos).

Ambas rutas admiten exclusivamente estos parámetros mediante *Query String*:
- `q`: Búsqueda por fragmento literal en el nombre del estudiante (ignora mayúsculas, soporta signos, máx 60 caracteres). Vacío = todos.
- `sala`: Filtro de coincidencia exacta (máx 80 caracteres). Vacío = todas.
- `orden`: `estudiante` (predeterminado), `personas-asc` o `personas-desc`. Desempate siempre por `_id`.
- `pagina`: Número entero entre 1 y 1000 (predeterminado: 1).
- `limite`: Número entero entre 1 y 20 (predeterminado: 2).

## 3. Diferencia conceptual: Buscar vs. Filtrar
- **Buscar (`q`)**: Opera verificando si el fragmento de texto introducido está *contenido* en algún lugar del campo objetivo (estudiante). Se implementa mediante `$regex` protegiendo los caracteres especiales matemáticos o de puntuación para evitar que actúen como operadores.
- **Filtrar (`sala`)**: Exige una coincidencia *exacta* e idéntica de toda la cadena de texto contra el valor guardado en la base de datos. 

## 4. Matriz de Pruebas Ejecutadas
*(Pruebas sobre base de 6 reservas de control)*

| Caso de Prueba | Parámetros enviados | Resultado Observado (API y Web) |
| :--- | :--- | :--- |
| **Consulta Inicial** | *Ninguno* | 200 OK. Total: 6, Límite: 2, Páginas: 3. Mostró 2 datos. |
| **Buscar y Filtrar** | `q=ana`, `sala=Sala Norte` | 200 OK. Total: 3. Mostró 2 datos. |
| **Página Siguiente** | Mismos criterios + `pagina=2` | 200 OK. Total 3. Mostró el 3er dato restante. Los enlaces de paginación web conservaron los criterios. |
| **Búsqueda Literal** | `q=A+B` | 200 OK. Total: 1. Resolvió sin error de regex. |
| **Sin coincidencias**| `q=ZZZ` | 200 OK. Total: 0, Páginas: 0. Arreglo `datos` vacío. Web mostró alerta de cero coincidencias. |
| **Fuera de Rango** | `q=ana`, `sala=Sala Norte`, `pagina=3` | 200 OK. Total: 3. Arreglo `datos` vacío. Web ofreció volver a la página 1. |
| **Error de Entrada** | `pagina=0` o variable duplicada | 400 Bad Request. API retornó JSON de error, Web retornó HTML general con enlace al catálogo. |
| **CRUD Previo** | `POST`, `PUT`, `DELETE` a `/:id` | Las funciones de altas, modificaciones parciales/totales y borrados siguen 100% operativas y sin alterar la consulta. |