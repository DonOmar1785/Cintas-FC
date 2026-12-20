# Verificación de actualización: cartones y reservas

- `npm test`: 17 pruebas exitosas. Incluyen el cálculo diferenciado de cartones y tapas, el saldo 20 − 50 = −30, el avance directo que lo convierte en −10 y la cobertura parcial por componentes, múltiples eventos, devolución/reversión, legado y pruebas del servicio de producción con repositorios y transacciones simulados.
- `npm run build`: TypeScript del backend y build de Vite correctos.
- Se amplió `backend/tests/integration.ts` para verificar el nuevo saldo sobre PostgreSQL. Esta prueba de integración no se ejecutó para esta actualización porque no hay PostgreSQL de pruebas disponible en el entorno. Nunca ejecutarla sobre la base real del taller.
- No se cambiaron los datos de Supabase, credenciales, Firebase, ni servicios reales de Render. No requiere cambios de esquema ni volver a ejecutar la migración.
- En el despliegue, comprobar los tres servicios y el frontend con datos de prueba después de actualizar GitHub. Evitar registrar dos veces una recepción que fue directamente a un evento.
