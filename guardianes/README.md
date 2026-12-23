# Guardianes de Brokers — tiempos de resolución

Va en un proyecto de Apps Script **nuevo**, no en el del tablero de riesgo: los dos tienen `doGet`
y este se limita a cuentas del mismo dominio de quien lo publica.

1. En script.google.com crea un proyecto nuevo.
2. En Configuración del proyecto, activa "Mostrar el archivo de manifiesto appsscript.json".
3. Copia `Code.gs`, `index.html` (archivo HTML llamado `index`) y `appsscript.json` desde la vista **Raw** de GitHub.
4. Ejecuta `obtenerDatos` una vez y autoriza BigQuery. Tu cuenta necesita permiso para consultar en `papyrus-master`.
5. Implementar → Nueva implementación → Aplicación web. Ejecutar como: tú. Acceso: solo tu organización.

## Reglas (al inicio del `<script>` de `index.html`)
- `EMPRESAS`: desde cuándo se cuenta. Brokers, desde la creación; Habi y Tuhabi, desde la primera asignación.
- `METAS`: solo Brokers, en horas hábiles: 75% en 24 h, 90% en 48 h y 100% en 72 h.
- `HORARIO`: qué horas de un día hábil cuentan. Hoy cuentan las 24, así que 24 h hábiles = 1 día hábil.
- `FESTIVOS`: festivos de México y Colombia de 2026 y 2027. **Agregar 2028 antes de que empiece.**

Para ver el diseño con datos inventados, abre `index.html?demo` en el navegador.
