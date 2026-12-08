# Tablero Operativo de Riesgo — Resumen de traspaso

Fecha del corte: 8 de diciembre de 2026
Repositorio: `cristyanbalbuena-cell/-tablero-riesgo-habi` (rama `main`)

Este documento resume el estado del proyecto y todo lo trabajado en la última sesión, para continuar en Claude Code.

---

## 1. Arquitectura

| Pieza | Qué hace | Dónde vive |
|---|---|---|
| `index.html` | Tablero principal: filtros, semáforos por área, ranking de colaboradores, asignación de quejas sin colaborador, plantillas de correo | GitHub (GitHub Pages) |
| `metricas.html` | Página de métricas: metas por área, tendencias, reincidencia, comparación mensual | GitHub; el tablero enlaza a `./metricas.html` |
| `Code.gs` | Web app de Apps Script: endpoints `doGet`/`doPost` y sincronización con BigQuery (`actualizarDesdeBigQuery`, trigger 2 veces al día) | Apps Script (copia en GitHub) |
| `AlertasDiarias.gs` | Alertas diarias a Google Chat, pestaña "Metas", histórico de métricas, backfill | Apps Script |
| Google Sheet | Pestañas `Tickets`, `Diccionario`, `Correcciones`, `Metas` e histórico de métricas | Drive |
| BigQuery | `papyrus-master.sac_gold.mart_informacion_detallada_interacciones_global` | GCP |

**Propiedades del script** (Configuración del proyecto → Propiedades del script). Nunca van en el código: `SPREADSHEET_ID`, `CHAT_WEBHOOK_URL` y los webhooks por grupo, como `CHAT_WEBHOOK_CO_SELLERS`.

**Endpoints de `doGet`:** `getTickets`, `getDict`, `getCorrections`, `getMetricas`, `getMetas` (nuevo). Sin `action`, sirve `index`.
**Acciones de `doPost`:** `saveTickets`, `saveDict`, `saveCorrections`. Sin acción, reenvía el texto a Google Chat.

**Alcance del conteo:** solo áreas cuyo `area_responsable` contiene "Trámites" (Trámites Sellers, Trámites Buyers, Trámites Inmobiliaria). Se excluyen Brokers y todas las demás áreas, incluidas "Sellers" y "Buyers" escritas sin "Trámites".

**Gerentes por área en `index.html`:**
- México: Luis Martín Nájera (Sellers y Buyers)
- Colombia: Paola Castañeda (Trámites Sellers) y Viviana Castillo (Trámites Buyers)

---

## 2. Cambios hechos en esta sesión

### 2.1 `Code.gs` — listo, falta publicarlo

1. **Ya no depende del año.** La consulta filtraba `EXTRACT(YEAR FROM fecha_creacion) = 2026`, lo que habría dejado el tablero, las métricas y las alertas en cero el 1 de enero. Ahora:
   ```js
   var FECHA_INICIO_HISTORICO = '2026-01-01';
   // ...
   AND fecha_creacion >= '${FECHA_INICIO_HISTORICO}'
   ```
   Trae 2026 completo y, desde el 1 de enero, también 2027.
2. **Ruta `getMetas` agregada** en `doGet`, que llama a `leerMetasJson_()` de `AlertasDiarias.gs`. Antes no existía: `index.html` y `metricas.html` la pedían, recibían el HTML de la página y usaban siempre las metas escritas en el código, sin mostrar error. Las alertas sí leían la pestaña, así que ambos lados podían medir contra metas distintas.

**Pasos para publicarlo:**
1. Copiar el archivo desde un editor de texto o desde la vista **Raw** de GitHub. Nunca desde el navegador como página web, porque se aplana en una sola línea y el primer `//` comenta todo el script.
2. Pegar en Apps Script y revisar que se vea en muchas líneas antes de guardar.
3. Ejecutar `actualizarDesdeBigQuery` a mano. El registro debe decir "Actualizados N tickets", con N parecido al de siempre.
4. Implementar → Administrar implementaciones → lápiz → **Nueva versión**. Es obligatorio porque cambió `doGet`.
5. Comprobar que `metricas.html` diga "Fuente de las metas: pestaña Metas del Sheet".

### 2.2 `index.html` — filtro por tipo de cliente y proceso

BigQuery no trae columnas de tipo de cliente ni de proceso, así que todos los tickets reales quedaban como "No identificado" y "—". Por eso los filtros Vendedor/Comprador y Compra/Venta dejaban el tablero vacío.

Se agregaron estas funciones antes de `applyFilters`:
```js
areaClave(t)  // "sellers" | "buyers" | null, a partir de t.area (sin acentos)
clienteDe(t)  // Sellers → "Vendedor", Buyers → "Comprador", otro → "No identificado"
procesoDe(t)  // Sellers → "Venta",    Buyers → "Compra",    otro → "—"
```
- Si el ticket ya trae el dato (tickets de ejemplo o CSV importado), se respeta.
- **Trámites Inmobiliaria queda como "No identificado"** por decisión del usuario, por ahora.
- Se usa en `applyFilters`, el buscador, las etiquetas de cada ticket y la plantilla de correo.
- Si alguien corrige el área de un ticket, el tipo de cliente cambia con ella.
- Comportamiento esperado: combinar "Vendedor" con el área "Trámites Buyers" deja el tablero vacío.

Para subirlo: editar en GitHub y recargar con Ctrl+F5. No requiere publicar versión en Apps Script.

### 2.3 `metricas.html` — nombres visibles con "Trámites"

Se agregó un mapa de etiquetas, solo para lo que se muestra en pantalla:
```js
const ETIQUETA_AREA = {
  'Trámites Sellers Colombia': 'Trámites Sellers Colombia',
  'Colombia - Buyers':         'Trámites Buyers Colombia',
  'Colombia - Inmobiliaria':   'Trámites Inmobiliaria Colombia',
  'México - Sellers':          'Trámites Sellers México',
  'México - Buyers':           'Trámites Buyers México',
  'México - Inmobiliaria':     'Trámites Inmobiliaria México',
};
function etiquetaArea(area) { return ETIQUETA_AREA[area] || area; }
```
- Se aplica en las tarjetas de metas, las gráficas y sus leyendas, el avance contra la base, la reincidencia, los colaboradores sin asignar y la comparación mensual.
- Encabezados de grupo: "Colombia — Trámites Sellers", "Colombia — Trámites Buyers e Inmobiliaria", "México — Trámites".
- **Las claves internas NO cambiaron** ("México - Sellers", etc.). Así están guardados el histórico de métricas y la columna `nombre_metricas` de la pestaña "Metas". Si se renombran, las gráficas se quedan vacías.

---

## 3. Análisis de México y nueva línea base

### Hallazgo
Las tarjetas de México mostraban 73, 40 y 37 quejas en 4 semanas, contra líneas base de 15.5, 3.5 y 4. Se revisó en BigQuery y **los números son reales**. Hay dos causas que se suman:

| Mes 2026 | Quejas México (todas las áreas) | En áreas de Trámites | % en Trámites |
|---|---|---|---|
| Jun | 84 | 17 | 20% |
| Jul | 131 | 35 | 27% |
| Ago | 190 | 39 | 21% |
| Sep | 281 | 81 | 29% |
| Oct | 347 | 134 | 39% |
| Nov | 360 | 169 | 47% |

1. El volumen total de México creció más de cuatro veces.
2. Una parte mayor llega a Trámites. Al mismo tiempo, Entregas y Postventa y las quejas sin área bajaron, lo que sugiere un cambio en la asignación o el enrutamiento.

El salto empieza la semana del **21 de septiembre** y se estabiliza desde la del **5 de octubre**.

### Nueva línea base (solo áreas Trámites)
Se usó el mismo método que la base original: la mediana de sumas móviles de 4 semanas, con datos del 5 de octubre al 30 de noviembre de 2026 (9 semanas). La suma de las últimas 4 semanas coincide con el tablero (72/41/38 contra 73/40/37; la diferencia de uno viene de correcciones manuales).

| Área | Base anterior (4 sem.) | Base nueva (4 sem.) | Por semana aprox. | Meta Q1 2027 (−15%) | Q2 2027 si se usa −30% |
|---|---|---|---|---|---|
| Trámites Sellers México | 15.5 | **72** | 15–18 | **61** | 50 |
| Trámites Buyers México | 3.5 | **41** | 9–10 | **35** | 29 |
| Trámites Inmobiliaria México | 4 | **35** | 9 | **30** | 25 |

- Las tres áreas se miden con ventana de 4 semanas.
- Buyers e Inmobiliaria **pasan a tener semáforo**: ya no son "volumen bajo".
- Sellers y Buyers siguen creciendo; Inmobiliaria está estable (34–38).

### Limitación técnica de la pestaña "Metas"
Los tres lectores (`index.html`, `metricas.html` y `leerMetas_()` en `AlertasDiarias.gs`) tratan una `meta_vigente` vacía como "sin meta" todo el tiempo, aunque `meta_siguiente` tenga valor. Si hoy se pone 35 y 30 solo en `meta_siguiente`, **no se activan el 1 de enero**.

**Solución acordada, sin tocar código:** hacer el cambio de trimestre a mano el **1 o 2 de enero de 2027**, antes de la alerta del lunes 4.

Columnas de la pestaña: `sub_area_clave | marca | area | nombre_metricas | ventana_semanas | linea_base | meta_vigente | etiqueta_vigente | meta_siguiente | etiqueta_siguiente | fecha_cambio`

| nombre_metricas | ventana_semanas | linea_base | meta_vigente | etiqueta_vigente |
|---|---|---|---|---|
| Trámites Sellers Colombia | 1 | 22 | 15 | Q1 2027 |
| Colombia - Buyers | 1 | 15 | 11 | Q1 2027 |
| Colombia - Inmobiliaria | 1 | 11 | 8 | Q1 2027 |
| México - Sellers | 4 | **72** | **61** | Q1 2027 |
| México - Buyers | 4 | **41** | **35** | Q1 2027 |
| México - Inmobiliaria | 4 | **35** | **30** | Q1 2027 |

- `meta_siguiente` = mismo valor que `meta_vigente`, o la meta de Q2 si ya existe.
- `etiqueta_siguiente` = `Q2 2027`; `fecha_cambio` = `2027-04-01`.
- **No tocar** `sub_area_clave`, `marca`, `area` ni `nombre_metricas`, porque son las llaves de cruce.

**Mejora opcional para Code:** hacer que los tres lectores activen `meta_siguiente` en `fecha_cambio` aunque `meta_vigente` esté vacía. Así el cambio de trimestre no dependería de editar la pestaña a mano.

---

## 4. Pendientes

### Para hacer ya (usuario)
- [ ] Publicar `Code.gs` (pasos en 2.1).
- [ ] Subir `index.html` y `metricas.html` a GitHub y recargar con Ctrl+F5.
- [ ] En GitHub, borrar `metricas (1).html` y `metricas_v2.html`. Son versiones viejas; el tablero solo enlaza `metricas.html`. Antes, confirmar que ningún favorito o mensaje apunte a ellos.

### Antes del 1 de enero de 2027
- [ ] Confirmar con operación de México qué cambió alrededor del 21 de septiembre (reasignación de áreas o pico real).
- [ ] Cambio de trimestre manual en la pestaña "Metas" el 1 o 2 de enero (tabla de la sección 3).
- [ ] Revisar con operación si las áreas "Sellers" (23 quejas en noviembre) y "Buyers" (28), sin "Trámites", son la misma área. **Por ahora no se cuentan.**

### Fuera del código
- [ ] Grupo de Chat de Trámites Sellers Colombia (webhook `CHAT_WEBHOOK_CO_SELLERS`): agregar a Paola Castañeda y quitar a Christina Muñoz.
- [ ] Actualizar la sección 5 del resumen y el Claude Doc explicativo, que todavía dicen Christina Muñoz.
- [ ] Confirmar que se regeneraron los webhooks de Google Chat que quedaron expuestos en el documento de traspaso.
- [ ] Definir las metas de Q2 2027 antes del 1 de abril.

### Mejoras de código pendientes (para Claude Code)
1. **Menú "Más opciones" abierto al cargar** (`index.html`, `#moreOptionsMenu`, cerca de la línea 329). El `style` inline tiene `display:none` y después `display:flex`, y gana el último. Quitar `display:flex` del estilo inicial y aplicarlo solo al abrir (el handler está cerca de la línea 1789).
2. **Paleta de `metricas.html`.** Usa `#5928E5` como violeta principal; el tablero usa `#6A06FA`. Además, `COLORES_AREA['Colombia - Inmobiliaria'] = '#1A1033'` se ve casi negro en las gráficas y en el número de la tarjeta.
3. **Nota de línea base en `metricas.html`** (`notaMetas`): dice "mediana semanal del 5 de enero al 20 de septiembre de 2026". Para México ya no es cierto si se carga la base nueva (5 de octubre al 30 de noviembre).
4. **Funciones sin uso en `metricas.html`:** `dibujarPorAsignar`, `dibujarResumenKPI`, `redibujarSemanal`. Solo es limpieza.
5. **Vista inicial opcional:** el tablero abre en "Semana actual" (`filters.periodo` y `selected` del `<select id="filterPeriodo">`). El usuario podría preferir "Semana anterior".
6. **Activación automática de `meta_siguiente`** (sección 3).

### A vigilar
- El campo `mes` de la consulta (`FORMAT_DATE('%B', ...)`) no trae año. El tablero no lo usa, pero un reporte externo que agrupe por `mes` mezclaría enero de 2026 con enero de 2027.
- La hoja `Tickets` crece sin límite, porque cada sincronización reescribe todo desde `FECHA_INICIO_HISTORICO`. Si el tablero empieza a cargar lento, subir esa fecha, por ejemplo a los últimos 12 meses.

---

## 5. Consultas de BigQuery usadas en el análisis

**Quejas de México por mes y área:**
```sql
SELECT FORMAT_DATE('%Y-%m', fecha_creacion) AS mes, area_responsable,
       COUNT(DISTINCT interaccion_id) AS quejas
FROM `papyrus-master.sac_gold.mart_informacion_detallada_interacciones_global`
WHERE motivo = 'Problema (queja / reclamo)'
  AND empresa = 'Tuhabi México'
  AND fecha_creacion >= '2026-06-01'
GROUP BY 1, 2
ORDER BY 1, 3 DESC
```

**Quejas de México por semana (mismos filtros que el tablero):**
```sql
WITH quejas AS (
  SELECT interaccion_id, DATE(fecha_creacion) AS fecha, area_responsable,
         ROW_NUMBER() OVER (PARTITION BY interaccion_id ORDER BY fecha_creacion DESC) AS fila
  FROM `papyrus-master.sac_gold.mart_informacion_detallada_interacciones_global`
  WHERE estado IN ('open','hold','pending','solved','closed','resolved')
    AND motivo = 'Problema (queja / reclamo)'
    AND empresa = 'Tuhabi México'
    AND fecha_creacion >= '2026-06-01'
)
SELECT DATE_TRUNC(fecha, WEEK(MONDAY)) AS semana,
       COUNTIF(area_responsable = 'Trámites Sellers')      AS tramites_sellers,
       COUNTIF(area_responsable = 'Trámites Buyers')       AS tramites_buyers,
       COUNTIF(area_responsable = 'Trámites Inmobiliaria') AS tramites_inmobiliaria,
       COUNTIF(area_responsable = 'Sellers')               AS sellers_sin_tramites,
       COUNTIF(area_responsable = 'Buyers')                AS buyers_sin_tramites,
       COUNT(*)                                            AS total_mexico
FROM quejas
WHERE fila = 1
  AND fecha < DATE_TRUNC(CURRENT_DATE('America/Mexico_City'), WEEK(MONDAY))
GROUP BY semana
ORDER BY semana
```

---

## 6. Archivos entregados en esta sesión

| Archivo | Estado |
|---|---|
| `Code.gs` | Sin filtro de año y con ruta `getMetas`. **Falta publicarlo en Apps Script.** |
| `index.html` | Filtro de tipo de cliente y proceso deducido del área. Conserva la paleta, Paola Castañeda, el clic al ranking y los 7 periodos. |
| `metricas.html` | Nombres visibles con "Trámites". Basado en la versión más reciente, la que sí muestra "Fuente de las metas". |
| `AlertasDiarias.gs` | Sin cambios en esta sesión. Ya tiene a Paola Castañeda en el comentario de CO Sellers y las metas de Q1 2027 con cambio el 2027-01-01. |

---

## 7. Brief de rediseño (siguiente proyecto en Claude Code)

### Objetivo
Llevar el tablero y la página de métricas a un nivel visual y de uso que se sienta como producto terminado. Quien lo abra debe saber, **en los primeros 10 segundos, dónde atacar las quejas**.

### Quién lo usa
- **Gerentes de área:** quieren ver su área, qué categorías y qué colaboradores concentran las quejas, y qué hacer esta semana.
- **Dirección:** quiere saber cómo vamos contra la meta en las 6 áreas, quién empeora y dónde está el problema más grande.
- **Equipo de riesgo:** quiere ver los focos rojos, la reincidencia y los casos sensibles (derechos de petición en Colombia).

El mismo tablero sirve a los tres: arriba la vista general para dirección y, al bajar o filtrar, el detalle para gerentes y riesgo.

### Problemas actuales a resolver
1. **Casi todo está en rojo**, así que el rojo ya no dice dónde actuar. Hace falta priorizar y no solo marcar "fuera de meta".
2. **Mucho texto dentro de las tarjetas** (notas de alcance, "volumen demasiado bajo…"). Debe ir en un ícono de información o en una nota única.
3. **No hay tendencia.** Un número suelto contra la meta no dice si el área mejora o empeora.
4. **El tablero y las métricas parecen dos productos distintos**: distinta paleta (`#6A06FA` contra `#5928E5`), distintas tarjetas y distintos estilos.
5. **Falta revisar cómo se ve en el celular.**

### Propuesta de estructura (primera pantalla = "dónde atacar")
1. **Franja de estado general:** las 6 áreas de Trámites en una sola fila, cada una con su número actual contra la meta, la flecha de cambio contra el periodo anterior y una línea pequeña de las últimas 8 semanas.
2. **"Dónde atacar esta semana":** una lista corta y priorizada (3 a 5 focos) que combine área × categoría × colaborador. Por ejemplo: "Trámites Sellers México · Pagos / Desembolso con retraso · 18 quejas (+7 contra la semana anterior)". El orden debe salir de datos reales, priorizando:
   - cuánto está el área por encima de su meta,
   - cuánto creció contra el periodo anterior,
   - qué tan concentrado está (una categoría o un colaborador que explica gran parte del área),
   - reincidencia (mismo `nid` con varias quejas).
3. **Mapa de calor de cumplimiento:** las 6 áreas por las últimas semanas del trimestre, verde o rojo contra la meta. Se ve de inmediato quién lleva tiempo mal y quién acaba de caer.
4. **Detalle al hacer clic:** área → categorías → subcategorías → colaboradores → tickets. Debe reutilizar el clic al ranking de colaboradores que ya existe.
5. **Abajo:** lo operativo que ya existe (asignación de quejas sin colaborador, plantillas de correo, importar CSV, "Más opciones").

Esto es una propuesta. Antes de construir, mostrar un primer boceto (una pantalla) y ajustar con el usuario.

### Principios de diseño
- **Una sola idea por pantalla:** "dónde atacar". Todo lo demás se subordina a eso.
- **El color significa algo:** rojo solo para lo que requiere acción, y menos rojo en total. El violeta de Habi `#6A06FA` es la identidad y no se usa como alerta.
- **Un solo sistema visual** para `index.html` y `metricas.html`: mismos tokens de color, tipografía, tarjetas y espaciado.
- **Números grandes y claros, texto mínimo.** Las explicaciones van en tooltips o en ícono de información.
- **Comparación siempre a la vista:** cada número va con su meta y su cambio contra el periodo anterior.
- **Funciona en celular** (gerentes) y en pantalla grande (dirección en juntas).
- **Sin datos inventados:** solo se pueden usar los campos que existen (`marca`, `area`, `colaborador`, `categoria`, `subcategoria`, `fecha`, `estado`, `nid`, `resumenIA`, `esDerechoPeticion`) y las metas de la pestaña "Metas".

### Reglas para no romper nada (importante)
El rediseño cambia **cómo se ve**, no **cómo se calcula**. No modificar sin preguntar al usuario:
- La lógica de filtros y periodos: `applyFilters`, `rangoPeriodo`, `semanasDelPeriodo`, `enPeriodo`, `isAuthorized`, `isActiveTicket`.
- Las metas y umbrales: `cargarMetas`, `umbralArea`, `umbralAnalista`, las claves internas de área ("México - Sellers", etc.) y la lectura de la pestaña "Metas".
- La carga y limpieza de datos: `rawObjToTicket`, `normalizeMarca`, `resolveColabAlias`, `aplicarCorrecciones`, `clienteDe`, `procesoDe`.
- Las llamadas a Apps Script (`APPS_SCRIPT_URL` / `BASE_URL` y las acciones `getTickets`, `getMetas`, `getCorrections`, `saveCorrections`, etc.).
- `Code.gs` y `AlertasDiarias.gs` no se tocan en el rediseño.

### Forma de trabajo
1. Trabajar en una rama nueva (por ejemplo `rediseno`), nunca directo en `main`.
2. Levantar el tablero en local y revisar con capturas en escritorio y en celular en cada vuelta.
3. **Validar que los números no cambien:** con los mismos filtros, cada tarjeta y cada total del diseño nuevo debe dar lo mismo que el actual.
4. Mostrar al usuario un primer boceto de la pantalla principal antes de rehacer todo.
5. Al terminar, el usuario revisa la rama y decide cuándo pasarla a `main` (GitHub Pages publica desde `main`).

### Criterios de aceptación
- Una persona que no conoce el tablero puede decir en 10 segundos cuál es el área y la categoría a atacar.
- Las dos páginas se ven como un solo producto.
- Los números coinciden con la versión actual para los mismos filtros.
- Se ve bien en un celular de 375 px de ancho y en una pantalla de 1920 px.
- El menú "Más opciones" ya no aparece abierto al cargar.
- Todo lo operativo actual sigue funcionando: asignación, correcciones, plantillas de correo, importar CSV y el clic al ranking.
