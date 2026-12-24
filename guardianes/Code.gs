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
//
// Inicio desde la asignación: BigQuery casi no llena primera_fecha_asignacion_guardian para
// Inmobiliaria México. Ahí se busca cuándo le llegó a la persona que hoy tiene el ticket:
//   primera  = fue la primera persona asignada;
//   ultima   = fue la última persona asignada;
//   estimada = no se pudo saber; se usa la fecha de guardián o la primera asignación.
var CONSULTA = `
WITH base AS (
  SELECT *,
    empresa = 'Tuhabi México' AND REGEXP_CONTAINS(
      LOWER(CONCAT(IFNULL(infra, ''), ' ', IFNULL(area_responsable, ''), ' ', IFNULL(equipo_solucion, ''))),
      r'inmobiliaria') AS es_inmobiliaria,
    -- Si el ticket solo tiene grupo y no agente, se toma a la última persona que lo tuvo.
    LOWER(TRIM(IF(REGEXP_CONTAINS(LOWER(IFNULL(asignado_a, '')), r'^\\s*$|inmobiliaria|sin asignar|no asignado'),
      ultimo_agente_asignado, asignado_a))) AS persona,
    LOWER(TRIM(primer_agente_asignado)) AS primera_persona,
    LOWER(TRIM(ultimo_agente_asignado)) AS ultima_persona
  FROM \`papyrus-master.sac_gold.mart_informacion_detallada_interacciones_global\`
  WHERE estado IN ('open', 'hold', 'closed', 'pending', 'resolved', 'solved')
    AND EXTRACT(YEAR FROM fecha_creacion) >= 2026
    AND empresa IN ('Brokers Habi', 'Brokers Tuhabi', 'Habi Colombia', 'Tuhabi México')
),
interacciones_unicas AS (
  SELECT
    interaccion_id, nid, empresa, categoria, subcategoria, estado, motivo,
    asignado_a, infra, area_responsable, equipo_solucion,
    -- El asunto solo se usa aquí para detectar el caso; no se envía a la página.
    REGEXP_CONTAINS(LOWER(CONCAT(IFNULL(categoria, ''), ' ', IFNULL(subcategoria, ''), ' ', IFNULL(asunto, ''))),
      r'derechos? de petici[oó]n') AS es_peticion,
    CAST(fecha_creacion AS STRING) AS creado,
    CAST(CASE
      WHEN NOT es_inmobiliaria THEN primera_fecha_asignacion_guardian
      WHEN persona = primera_persona AND primera_fecha_asignacion IS NOT NULL THEN primera_fecha_asignacion
      WHEN persona = ultima_persona AND ultima_fecha_asignacion IS NOT NULL THEN ultima_fecha_asignacion
      ELSE COALESCE(primera_fecha_asignacion_guardian, primera_fecha_asignacion)
    END AS STRING) AS asignado,
    CASE
      WHEN NOT es_inmobiliaria THEN 'guardian'
      WHEN persona = primera_persona AND primera_fecha_asignacion IS NOT NULL THEN 'primera'
      WHEN persona = ultima_persona AND ultima_fecha_asignacion IS NOT NULL THEN 'ultima'
      ELSE 'estimada'
    END AS origen_asignado,
    CAST(fecha_solucion AS STRING) AS resuelto,
    ROW_NUMBER() OVER (PARTITION BY interaccion_id ORDER BY fecha_creacion DESC) AS fila
  FROM base
  WHERE motivo = 'Problema (queja / reclamo)'
    OR (STARTS_WITH(motivo, 'Pregunta') AND (empresa IN ('Brokers Habi', 'Brokers Tuhabi') OR es_inmobiliaria))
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
