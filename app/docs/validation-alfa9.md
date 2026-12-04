# Alfa 9 — validación real
- ZIP Alfa 8: unzip -t correcto; 160 pruebas originales pasan (regression-alfa9.txt).
- 176 pruebas locales pasan, 16 nuevas (tests-alfa9.txt).
- 65 comprobaciones Firestore no ejecutadas: ERR_MODULE_NOT_FOUND; DNS npm no resuelve. Chromium ERR_BLOCKED_BY_ADMINISTRATOR. GitHub sin repositorio accesible ITINERA.
- Migración candidata reversible split/join de itinerario: documentos por día y actividad, revisión y orden. No integrada en cliente Firebase. Las reglas activas quedan intactas; propuesta de validadores en normalized-rules-candidate.txt, sin habilitar escrituras. Falta manifiesto y activación atómica; validar fechas reales y zonas IANA requiere estrategia adicional.
- Ejemplo de cuotas: 5 días, 30 actividades, 1 cabecera = 36 documentos, 3600 lecturas por 100 aperturas completas frente a 100 lecturas del documento anidado (sin metadatos ni consultas auxiliares). Máximo 60 días x 40 actividades = 2461 documentos por instantánea; no cabe en una sola operación atómica de escritura. Preferir escritura de cambios individuales y publicación compacta con límites, no duplicar todo en cada edición.
- Candidatos de acceso: 128 bits aleatorios por audiencia; enlace fragmento; caducidad y revocación locales; no publicación remota, no QR, no vista pública operativa. Proyección sigue siendo metadatos. No guardar datos privados en snapshots públicos.
- Historial: snapshot local de itinerario, no historial persistente ni restauración. Directorio, auditoría administrativa, persistencia y colaboración integrada pendientes. No se amplían fichas turísticas sin fuentes verificadas.
- Roadmap 200 tareas, 8 cerradas históricas; sin cierres nuevos. Sin despliegue ni contratación.
