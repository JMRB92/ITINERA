# Desbloqueo de validación remota (sin publicar)

Estado: búsqueda del conector de GitHub sin resultados para ITINERA; consulta directa `jmrb92/ITINERA` devolvió HTTP 404. Esto significa que el repositorio no es accesible mediante la conexión actual; no demuestra que no exista. Las operaciones disponibles del conector no incluyen crear repositorios. No se ha escrito en otros repositorios.

1. Crear o habilitar el acceso a un repositorio **privado** ITINERA, inicializado con README, en GitHub. Autorizarlo en la integración de GitHub y comprobar que el conector puede acceder y escribir. No habilitar GitHub Pages.
2. Incorporar el contenido del respaldo interno a una rama `validation/alfa10`, sin datos reales, credenciales administrativas, archivos `.env` ni claves privadas. Verificar permisos de modificación de workflows. No mezclar con otras aplicaciones.
3. Ejecutar `.github/workflows/validate.yml` (push en rama `validation/**` o ejecución manual). El flujo solo realiza validaciones; utiliza el identificador de demostración `demo-itinera`, no un proyecto real, y no contiene comandos de despliegue. Mantener el plan gratuito y revisar las cuotas de Actions antes de ejecutar; no autorizar gastos si se agotan.
4. Revisar los tres trabajos: local (Node y decodificación independiente de QR), Firestore (65 aserciones reales), browser (cinco páginas y dos vistas de demostración a dos tamaños). Verificar logs de todas las aserciones; un archivo de workflow no constituye una ejecución satisfactoria.
5. Corregir resultados fallidos; repetir solo las pruebas necesarias. No habilitar Firebase público ni migración hasta disponer de evidencias de integración y revisión de seguridad. Las pruebas en emulador no sustituyen por sí solas la prueba del proyecto Spark ni la revisión de producción.

Bloqueos locales registrados: `EAI_AGAIN` en npm, `ERR_MODULE_NOT_FOUND` en rules-unit-testing, `ERR_BLOCKED_BY_ADMINISTRATOR` en Chromium. No hay navegadores alternativos de Playwright instalados. No se modifican las políticas del entorno.
