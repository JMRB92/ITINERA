# ITINERA v1.00 Alfa 2
Respaldo interno acumulativo de Alfa 1. Prototipos HTML estáticos, núcleo local, identidad SVG y documentación. No publicar como aplicación funcional: no hay Firebase ni autenticación real. Formularios deshabilitados deliberadamente.

Pruebas: `npm test` (Node 22). `python tests/browser.py` requiere Playwright y Chromium; ejecución bloqueada por política del entorno tanto en localhost como en file://. No se afirma validación visual ni instalación PWA. `docs/roadmap.md` conserva las 200 tareas. `docs/tests-alfa2.txt` contiene resultados reales. La proyección pública actual es solo de metadatos y no sustituye reglas Firestore. No se incluye la imagen de referencia por licencia desconocida.

## Alfa 3
Infraestructura candidata Firebase y autenticación preparada; configuración nula, sin despliegue. Véase docs/validation-alfa3.md y docs/architecture.md. `npm test` ejecuta pruebas locales. Las reglas requieren emulador y revisión adicional antes de producción. No habilitar acceso real todavía.

## Alfa 4
Panel administrativo candidato, reglas ampliadas y flujo de validación sin despliegue. 75 pruebas locales superadas; 29 comprobaciones Firestore preparadas, ninguna ejecutada. npm EAI_AGAIN y Chromium ERR_BLOCKED_BY_ADMINISTRATOR. No se encontró repositorio ITINERA accesible en GitHub; flujo preparado localmente. Configuración Firebase sigue nula. Roadmap intacto, 8/200 verificado. Véase docs/validation-alfa4.md.

## Alfa 5
Panel docente inicial: borradores multidestino, edición, copia, archivo/restauración y filtros. Registro administrativo de operaciones de interfaz y catálogo oficial vacío. Configuración Firebase sigue desactivada. Véase `docs/validation-alfa5.md` para resultados y bloqueos reales. No desplegar.

## Alfa 6
Recuperación del ZIP Alfa 5, editor guiado rápido/avanzado, 30 módulos ordenables, diseño restringido, catálogo inicial de destinos y previsualización de estructura por audiencia. Copia automática temporal en memoria (no persistente). Reglas candidatas de auditoría atómica obligatoria para escrituras cliente de centros y profesores. 116 pruebas locales superadas. Firebase y navegador siguen bloqueados; no activar configuración ni publicar. Véase docs/validation-alfa6.md. Roadmap 8/200, sin nuevos cierres integrados.

## Alfa 7
Editor de itinerarios privado, horas locales con detección de ambigüedad DST, solapamientos entre países y días, importación textual estricta, recuperación optativa local y catálogo preliminar de monumentos. 143 pruebas locales superadas; 53 comprobaciones Firestore preparadas, ninguna ejecutada. Sin despliegue. Véase docs/validation-alfa7.md. Roadmap intacto (8/200).

## Alfa 8
Colaboración candidata por UID, revisión optimista, revocación y transferencia de propietario; 160 pruebas Node superadas, 65 aserciones Firestore pendientes, 12 registros preliminares de monumentos. Véase `docs/validation-alfa8.md`. Firebase y publicación siguen desactivados. Roadmap intacto.

## Alfa 9
Migración candidata reversible a documentos individuales de días y actividades, cálculo de cuotas, instantánea local de historial y emisión local de accesos diferenciados de 128 bits. No conectados a Firebase; reglas activas intactas. 176 pruebas locales superadas, 65 Firestore pendientes. Véase docs/validation-alfa9.md. Roadmap 8/200. No publicar.

## Alfa 10
Recuperación verificada de Alfa 9. Generador QR local, decodificación independiente de matrices y SVG (cinco enlaces de prueba; incluye dos emitidos por el candidato de accesos), proyección compacta revisable, vistas de demostración de alumnado/familias (`?demo=1`), historial privado candidato con prueba en disco, recuperación local reforzada, directorio local y cuatro fichas turísticas enriquecidas con fuentes oficiales. No hay publicación ni migración real, no se ha modificado la configuración Firebase ni las reglas activas. `npm test` supera 219 pruebas; el navegador y las 65 aserciones Firestore siguen bloqueados. Véase `docs/validation-alfa10.md`, `docs/storage-contract-alfa10.md` y `docs/ci-runbook-alfa10.md`. Roadmap 9/200, cierre exclusivo de la generación QR (085), no del acceso QR (093). No desplegar.

## Alfa 11
Ver docs/validation-alfa11.md. Adaptador de publicación local experimental; sin despliegue.

## Alfa 12
QR de demostración vinculado a las rutas de visitantes y a sus tokens sintéticos; doce fichas con fuentes oficiales parciales. 239 pruebas locales superadas y 14 decodificaciones independientes en la última ejecución. Los fallos intermedios se conservan. Firebase y navegador siguen bloqueados; 65 pruebas Firestore pendientes, roadmap 9/200. Véase docs/validation-alfa12.md. No desplegar.

## Alfa 13
Véase docs/validation-alfa13.md. Sin despliegue.

## Alfa 14
Regresión limpia: 243/243; suite final: 244/244. Se añaden referencias geográficas documentadas (no entradas verificadas) y criterios finitos de aceptación en `docs/acceptance-alfa14.md`. GitHub devuelve 404, Firestore no puede importar rules-unit-testing y Chromium bloquea navegación. No se modifican reglas ni se despliega. 9/200 tareas cerradas históricamente; ninguna nueva.

## Alfa 16
Corrección de coherencia de versión, aceptación local de migración máxima y mejora de evidencias CI. Véase `docs/validation-alfa15.md`. Sin nuevos cierres ni publicación.

## Alfa 16
Laboratorio local y doce plantillas candidatas. Véase docs/validation-alfa16.md.

## Alfa 17 — finalización intensiva
Herramientas locales en profesorado y visitantes; plantilla XLSX, importación/exportación XLSX acotada, programa PDF, cuestionarios, cuaderno local, evaluación y caché estática experimental. Doce borradores de plantillas con actividades cada día, pendientes de aprobación. Sin despliegue. Evidencias: `docs/tests-alfa17.txt`, `docs/documents-independent-alfa17.txt`, `docs/browser-alfa17.txt`.

## Alfa 18
Cuaderno cifrado, exportación JSON verificada, cuestionario visual y CSV. 294 pruebas Node superadas. 11/200 actuaciones cerradas. Véase docs/validation-alfa18.md.

Alfa 19: documentos PDF de familias, dossier y carteles QR de demostración integrados en herramientas locales. Ver docs/validation-alfa19.md.

## Alfa 20 recuperada
Reconstruida desde Alfa 19: catálogo y favoritos voluntarios locales, caché de catálogos y 302 pruebas Node superadas. No se recuperó la carpeta de la ejecución anterior de Alfa 20; no se certifica integración ni se modifica el roadmap.

### Alfa 20 — revisión acumulativa
Se recuperó el ZIP de 206 archivos (302 pruebas). Se incorporaron avisos locales de prueba, persistencia voluntaria del equipaje y gymkana, consulta y copia fechada de plantillas candidatas, referencias cartográficas y estado actual/siguiente del itinerario. No se habilita Firebase ni publicación. El tablón comparte datos ficticios en un navegador: el filtro de audiencia no es autorización. Validación de navegador y 65 comprobaciones Firestore pendientes; se mantienen los criterios y 200 tareas del roadmap. Registro: `docs/tests-alfa20-r2.txt`.

Corrección de integración: validación de actualización común y UID de colaborador. 314 pruebas locales superadas. Pendiente resultado remoto; conexión real desactivada.

Corrección de validación selectiva: pendiente de emulador remoto. No desplegar.
