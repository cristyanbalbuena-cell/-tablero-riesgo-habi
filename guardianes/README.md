# Guardianes — tiempos de resolución

Va en un proyecto de Apps Script **nuevo**, no en el del tablero de riesgo: los dos tienen `doGet`
y este se limita a cuentas del mismo dominio de quien lo publica.

1. En script.google.com crea un proyecto nuevo.
2. En Configuración del proyecto, activa "Mostrar el archivo de manifiesto appsscript.json".
3. Copia `Code.gs`, `index.html` (archivo HTML llamado `index`) y `appsscript.json` desde la vista **Raw** de GitHub.
4. Ejecuta `obtenerDatos` una vez y autoriza BigQuery. Tu cuenta necesita permiso para consultar en `papyrus-master`.
5. Implementar → Nueva implementación → Aplicación web. Ejecutar como: tú. Acceso: solo tu organización.

## Reglas (al inicio del `<script>` de `index.html`)
- **Brokers:** dudas y quejas, desde la creación, metas en horas hábiles (`TRAMOS`).
- **Habi y Tuhabi:** solo quejas, desde la primera asignación al guardián (`primera_fecha_asignacion_guardian`), metas en horas calendario (`METAS_HABI`). El filtro permite verlo desde la creación. El periodo se agrupa por la fecha de inicio e incluye los abiertos, como los reportes de Nivel 1 y 2.
- **Inmobiliaria México:** dudas y quejas, desde que le llega a la persona asignada (ver el comentario de `CONSULTA` en `Code.gs`), metas en horas calendario (`TRAMOS_INMO`).
  Los tickets del grupo Customer Inmobiliaria sin agente le cuentan a su guardián.
- `NIVELES`: qué categorías son nivel 1 y 2 en cada infra. Nivel 3 son los derechos de petición de Colombia: 8 días hábiles.
- `leToca`: a qué guardián le corresponde cada ticket.
- `HORARIO`: lunes a sábado de 9:00 a 18:00, hora de cada país. 24 h hábiles son 2 días hábiles y 6 horas.
- `GUARDIANES`: los nombres, comparados con `asignado_a`.
- `FESTIVOS`: festivos de México y Colombia de 2026 y 2027. **Agregar 2028 antes de que empiece.**

Para ver el diseño con datos inventados, abre `index.html?demo` en el navegador.
