# Verificación de actualización: lados, centros y asignaciones
- npm test: 30 pruebas exitosas. Comprueban medidas de 25/30 cm, anchos exclusivos de pecheras, centro blanco de moradas, compatibilidad con eventos anteriores, avances y débitos sin duplicar, procedencia obligatoria, límites y el ejemplo 71 / 70 = 1 con asignación a dos ferias.
- node frontend/tests/material-progress.mjs: verifica render de los componentes originales, tabla de producción, campos de cantidad vacíos, radios sin preselección, Completar todos, minidescripción y oferta de asignar un ingreso a eventos.
- npm run build: backend TypeScript y frontend Vite compilados. Vite informa una advertencia no bloqueante por tamaño de bundle.
- La prueba de integración aislada de PostgreSQL incluye dos asignaciones concurrentes del mismo material; no se ejecutó aquí porque no hay una base de pruebas disponible. No probar en producción.
- No se ejecutaron migraciones, cambios de datos, modificaciones de credenciales ni despliegues en Render. Se recalculan eventos activos con las nuevas reglas y se preservan las entregas cerradas, los movimientos físicos y los registros previos.
