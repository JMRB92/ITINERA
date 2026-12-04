# Criterios finitos de aceptación — Alfa 14
No se modifica el estado de las 200 tareas. Cada fila exige evidencia de ejecución y revisión, no solo código. Los criterios son mínimos y no sustituyen el alcance original.

| Tareas | Criterio de cierre | Evidencia necesaria |
|---|---|---|
| 004, 061–070 | Migrar un viaje vacío, uno multidestino y uno con 60 días/40 actividades por día; igualdad semántica antes/después, rechazo de documentos inválidos y huérfanos, reintento sin pérdida, edición concurrente sin sobrescritura y restauración | Emulador y navegador; costes medidos |
| 005–006, 026–030, 071–080 | Dos centros, propietario/editor/colaborador, suspendidos; alta, cambio y revocación, transferencia, rechazo de acceso cruzado y permisos falsificados; dos clientes simultáneos | 65 aserciones originales más casos de integración necesarios |
| 008, 021–023, 188, 193 | Proyecto Spark confirmado sin facturación, cuotas documentadas, medición de lecturas/escrituras y comportamiento al agotarlas | Configuración real y medición, sin habilitar Blaze |
| 009 | Repositorio autorizado, rama de validación, tres jobs ejecutados, no despliegue | URL, SHA, logs y resultados |
| 012, 015–020, 031–039, 041–060 | Cuatro vistas a 360/1280 px, navegación y formularios sin errores; alta, edición, archivo, búsqueda, copia, previsualización y persistencia mediante usuario autorizado | Playwright con emulador y casos positivos/negativos |
| 040 | Escritura administrativa y registro indivisibles; rechazar registro ausente, huérfano, repetido y falsificado; documentar excepciones de consola/Admin SDK | Emulador con evidencia por caso |
| 059, 070 | Recuperar borrador tras recarga, cerrar sesión sin mostrar datos de otro usuario, detectar conflicto y restaurar como revisión nueva | Dos sesiones y fallo simulado de almacenamiento |
| 081–090, 091–100 | Publicar, abrir QR y código en un segundo cliente sin registro, aislar audiencias, renovar y revocar ambos códigos, denegar caducados y ocultar datos privados; probar suspensión y transferencia | Navegador + emulador, reglas de lectura directa y listado |
| 104, 124, 139–140 | Doce fichas con fuentes, ubicación, entrada, accesibilidad, condiciones escolares, ilustración autorizada y revisión administrativa | Lista individual por ficha, fuente y fecha; revalidar antes de viajar |

## Puerta de integración
No desplegar. La ejecución local de 243 pruebas no sustituye las 65 de Firestore ni el navegador. GitHub devuelve 404; se requiere acceso a un repositorio dedicado. Usar solo datos ficticios y el proyecto demo-itinera.
