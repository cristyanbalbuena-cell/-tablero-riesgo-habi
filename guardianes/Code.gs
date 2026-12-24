// Tablero de tiempos de resolución — Guardianes de Brokers.
// Va en un proyecto de Apps Script PROPIO, separado del tablero de riesgo.
var BIGQUERY_PROJECT_ID = 'papyrus-master';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Guardianes de Brokers — Tiempos de resolución')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// La llama la página. Si los datos no cambiaron, BigQuery responde desde su caché.
function obtenerDatos() {
  return JSON.stringify({
    actualizado: new Date().toISOString(),
    tickets: consultar_(CONSULTA)
  });
}

// No se traen asunto ni resúmenes de IA: pueden tener datos personales y no se usan.
// Quejas de todas las empresas y, solo de Brokers e Inmobiliaria México, también «Pregunta (dudas / solicitudes)».
// Las fechas van como texto para conservar la hora solo cuando la columna la tiene.
var CONSULTA = `
WITH interacciones_unicas AS (
  SELECT
    interaccion_id, nid, empresa, categoria, subcategoria, estado, motivo,
    asignado_a, infra, area_responsable, equipo_solucion,
    -- El asunto solo se usa aquí para detectar el caso; no se envía a la página.
    REGEXP_CONTAINS(LOWER(CONCAT(IFNULL(categoria, ''), ' ', IFNULL(subcategoria, ''), ' ', IFNULL(asunto, ''))),
      r'derechos? de petici[oó]n') AS es_peticion,
    CAST(fecha_creacion AS STRING) AS creado,
    -- La del guardián; primera_fecha_asignacion es la de cualquier agente.
    CAST(primera_fecha_asignacion_guardian AS STRING) AS asignado,
    CAST(fecha_solucion AS STRING) AS resuelto,
    ROW_NUMBER() OVER (PARTITION BY interaccion_id ORDER BY fecha_creacion DESC) AS fila
  FROM \`papyrus-master.sac_gold.mart_informacion_detallada_interacciones_global\`
  WHERE estado IN ('open', 'hold', 'closed', 'pending', 'resolved', 'solved')
    AND (
      motivo = 'Problema (queja / reclamo)'
      OR (STARTS_WITH(motivo, 'Pregunta') AND (
        empresa IN ('Brokers Habi', 'Brokers Tuhabi')
        OR (empresa = 'Tuhabi México' AND REGEXP_CONTAINS(
          LOWER(CONCAT(IFNULL(infra, ''), ' ', IFNULL(area_responsable, ''), ' ', IFNULL(equipo_solucion, ''), ' ', IFNULL(asignado_a, ''))),
          r'inmobiliaria|margarita.*cer[oó]n'))
      ))
    )
    AND EXTRACT(YEAR FROM fecha_creacion) >= 2026
    AND empresa IN ('Brokers Habi', 'Brokers Tuhabi', 'Habi Colombia', 'Tuhabi México')
)
SELECT * EXCEPT(fila) FROM interacciones_unicas WHERE fila = 1`;

function consultar_(sql) {
  var r = BigQuery.Jobs.query({ query: sql, useLegacySql: false }, BIGQUERY_PROJECT_ID);
  var id = r.jobReference.jobId;
  var opciones = { location: r.jobReference.location };
  while (!r.jobComplete) {
    Utilities.sleep(500);
    r = BigQuery.Jobs.getQueryResults(BIGQUERY_PROJECT_ID, id, opciones);
  }
  var campos = r.schema.fields.map(function (f) { return f.name; });
  var salida = [];
  while (true) {
    (r.rows || []).forEach(function (fila) {
      var o = {};
      campos.forEach(function (c, i) { o[c] = fila.f[i].v; });
      salida.push(o);
    });
    if (!r.pageToken) return salida;
    r = BigQuery.Jobs.getQueryResults(BIGQUERY_PROJECT_ID, id,
      { location: opciones.location, pageToken: r.pageToken });
  }
}
