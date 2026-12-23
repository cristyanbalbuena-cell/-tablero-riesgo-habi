# Guardianes de Brokers — tiempos de resolución

Va en un proyecto de Apps Script **nuevo**, no en el del tablero de riesgo: los dos tienen `doGet`
y este se limita a cuentas del mismo dominio de quien lo publica.

1. En script.google.com crea un proyecto nuevo.
2. En Configuración del proyecto, activa "Mostrar el archivo de manifiesto appsscript.json".
3. Copia `Code.gs`, `index.html` (archivo HTML llamado `index`) y `appsscript.json` desde la vista **Raw** de GitHub.
4. Ejecuta `obtenerDatos` una vez y autoriza BigQuery. Tu cuenta necesita permiso para consultar en `papyrus-master`.
5. Implementar → Nueva implementación → Aplicación web. Ejecutar como: tú. Acceso: solo tu organización.

La meta se configura en `META_DIAS`, en `Code.gs`, en días corridos.
Para ver el diseño con datos inventados, abre `index.html?demo` en el navegador.
