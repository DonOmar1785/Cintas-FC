# Verificación de actualización: lados, centros y asignaciones
- npm test: 30 pruebas exitosas. Comprueban medidas de 25/30 cm, anchos exclusivos de pecheras, centro blanco de moradas, compatibilidad con eventos anteriores, avances y débitos sin duplicar, procedencia obligatoria, límites y el ejemplo 71 / 70 = 1 con asignación a dos ferias.
- node frontend/tests/material-progress.mjs: verifica render de los componentes originales, tabla de producción, campos de cantidad vacíos, radios sin preselección, Completar todos, minidescripción y oferta de asignar un ingreso a eventos.
- npm run build: backend TypeScript y frontend Vite compilados. Vite informa una advertencia no bloqueante por tamaño de bundle.
- La prueba de integración aislada de PostgreSQL incluye dos asignaciones concurrentes del mismo material; no se ejecutó aquí porque no hay una base de pruebas disponible. No probar en producción.
- No se ejecutaron migraciones, cambios de datos, modificaciones de credenciales ni despliegues en Render. Se recalculan eventos activos con las nuevas reglas y se preservan las entregas cerradas, los movimientos físicos y los registros previos.

## Centros de finalistas
- npm test: 34 pruebas exitosas; cuatro nuevas pruebas validan los totales de finalistas, excepción explícita, registros y reservas anteriores, y cierre histórico con regla 3.
- node frontend/tests/material-progress.mjs: también comprueba que el centro blanco de 25 cm quede fijo por defecto y que al activar la excepción se permitan valores personalizados.
- npm run build: correcto (misma advertencia no bloqueante sobre tamaño del bundle).
- No se conectó a la base de producción ni se ejecutó migración SQL. No se realizó despliegue.

## Estrellas y completadas
- npm test: 41 pruebas exitosas. Se incluyen autorización de autorrelleno sin escrituras antes de confirmar, control de revisión y límites, transferencia de avances y débitos anteriores, agrupación por composición, uso de estrellas del stock, cintas sin estrella y exclusión de componentes de terminadas.
- node frontend/tests/material-progress.mjs: renderiza tabla de estrellas, selección de procedencia, botones +1/+X y diálogo de autorrelleno, además de las comprobaciones anteriores.
- npm run build: correcto. No se ejecutó la integración en PostgreSQL ni se desplegó o migró la BD de producción.
