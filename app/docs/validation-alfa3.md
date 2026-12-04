# Validación Alfa 3
- ZIP Alfa 2 recuperado; 49/49 antes de cambios.
- 59/59 pruebas locales después de cambios (10 nuevas de autorización cliente y configuración ausente). Pruebas estáticas adaptadas a formularios deshabilitados y versión nueva.
- Chromium: servidor local correctamente configurado, ERR_BLOCKED_BY_ADMINISTRATOR. No validación visual.
- npm view firebase-tools: agotó tiempo de 12 segundos; firebase CLI y emulador no disponibles. Reglas sin compilar ni ejecutar.
- Pruebas de emulador preparadas en validation/rules.mjs (17 aserciones), no ejecutadas. En entorno con red instalar dependencias de desarrollo firebase-tools, @firebase/rules-unit-testing y firebase compatibles; ejecutar `npx firebase emulators:exec --project demo-itinera --only firestore "node validation/rules.mjs"`. Nunca apuntar pruebas a producción.
- No se ha desplegado ni creado proyecto remoto. No marcar tareas de Firebase o seguridad como terminadas. Roadmap conserva las 200 tareas y las ocho previamente verificadas.
