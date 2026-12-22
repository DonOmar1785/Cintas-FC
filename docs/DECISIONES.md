# Decisiones de diseño y alcance — Cintas FC

## Reglas ajustadas por las respuestas del usuario
- Inventario general de insumos y lotes ensamblados. Los lotes se identifican por composición exacta, no solo por el nombre.
- Los cambios de tamaño/color incompatibles excluyen avances sin destruir historial; recuperación explícita al stock si existe físicamente.
- La finalización con faltantes obliga a dos confirmaciones sucesivas en backend, con motivo y snapshot. El desafío expira y se invalida ante modificaciones.
- Centros de 30 cm blancos o del color. Quinto siempre blanco; tricolor siempre azul 25 cm.
- Se mantiene el logotipo oficial, estética negra y dorada, navegación táctil. Inventario general es un ítem adicional; en móvil los accesos secundarios se alojan en Menú.
- Estados semiterminados según seis banderas aplicables. No hay orden forzado. Para marcar una unidad terminada debe existir un lote con todas las banderas aplicables; materiales sueltos por sí solos no constituyen una premiación terminada.
- Actualización entre turnos por sondeo cada 12–15 s (no WebSocket).
- Las reservas de todos los insumos se calculan desde los faltantes de los eventos activos en una sola instantánea PostgreSQL, sin modificar el saldo registrado ni duplicar Kardex. El saldo disponible puede ser negativo en cualquier insumo; el saldo físico sigue sujeto a las restricciones existentes. La atribución por evento es estimada, priorizando existencias para eventos de actualización más antigua. El Kardex conserva movimientos físicos.
- Los avances de taller se interpretan por defecto como insumos recibidos/fabricados directamente y reducen la reserva sin consumir stock. Los débitos físicos previos se conservan; las correcciones y devoluciones siguen aplicando diferencias. Un lote incompatible pierde cobertura y vuelve a generar demanda sin reinterpretar sus piezas hasta corregirlo o recuperarlo. Completar o eliminar libera las reservas pendientes; reabrir las recalcula. No hay migración destructiva ni reescritura de históricos.
- Recuperar un ensamble incompatible lo coloca en el inventario general con su composición original; no desarma sus componentes.
- No se permite editar un evento completado sin reabrirlo primero (solo supervisor).
- El evento conserva un documento de líneas y lotes JSONB. Se bloquea por fila y se validan cantidades/propiedades en backend, con límite de 150 líneas y 1000 registros. Los historiales son tablas separadas append-only.
- No se generan dinero ni contabilidad financiera.

## Nueva regla de materiales y avance
- Toda premiación lleva roseta y botón, incluso las cintas sin estrella. Las estrellas requieren por defecto un par de tiras de 70 del color correspondiente, también en festivales; se puede sustituir por una unidad genérica de espuma o de cartón con pita. Este último se cuenta como insumo superior separado de base y tapa.
- La edición avanzada permite definir el reemplazo por ítem. En Por hacer hay una tabla por material con requerido, hecho, faltante y botón de registro directo. El avance suelto utiliza el flujo transaccional existente y se traslada al lote al ensamblar, sin duplicar cantidades.
- Los eventos activos creados antes de la actualización se normalizan al leer y se guardan con la nueva regla al editar/registrar avance. Las rosetas ausentes toman el primer tipo válido configurado en el pedido o, si no existe, el tipo predeterminado (festival: Corriente; otros: Americana). Los lotes históricos mantienen su cobertura y débitos originales. Las entregas cerradas mantienen la regla histórica hasta que el supervisor las reabra.

## Revisión de medidas y asignaciones
- Cada lado se identifica por cm, color y ancho. Solo pecheras tricolor usan ancho de 25 cm. Moradas asnales y campeonatos llevan centro blanco de 25 cm.
- Versión de reglas 3: recalcular eventos activos sin reescribir el stock o los movimientos históricos. Identificar categorías por su rol predeterminado, nombre o ID original. Los lotes guardados se proyectan según su configuración anterior; se conserva el registro original de las claves reclasificadas y los débitos. Los eventos cerrados mantienen su versión hasta reabrirlos. No se presupone una medida de lados sueltos ambiguos.
- Al registrar cantidades nuevas no se admiten excedentes ni lotes por encima de la cantidad requerida (los excesos anteriores no se borran). La procedencia se elige explícitamente; no hay valor predeterminado. El atajo Completar todos rellena la cantidad pendiente.
- Tras un ingreso físico, se ofrece asignar material a uno o varios eventos pendientes. Cada asignación se valida con el evento bloqueado y el stock físico bloqueado; las rosetas aún pueden tener déficit disponible por reserva, pero no hay nuevas asignaciones GLOBAL sin piezas físicas suficientes. Los ajustes manuales y los débitos históricos no se reescriben.

## Centros de finalistas (regla 4)
- Todas las finalistas usan centro de 25 cm blanco por defecto: 32 centros en la feria predeterminada y 16 en el festival predeterminado. Esto es independiente de la elección general de centros.
- Cada ítem finalista puede activar una excepción explícita en la edición avanzada para personalizar centro y medida. Los lados mantienen la medida del centro.
- Los eventos activos anteriores se normalizan al consultar y sus reservas se recalculan; no se reclasifican centros físicos, no se alteran débitos ni cantidades de premiaciones. Los avances previos de otros componentes se conservan. Las entregas cerradas con reglas anteriores mantienen su cálculo, hasta reabrirlas.
- No requiere migración SQL; la versión de reglas se guarda en las líneas JSONB cuando se registra un cambio normal del evento.

## Flujo de estrellas y premiaciones al 100%
- Estrellas son bases agrupadas por color y composición exacta (cartón, lujo y moños). No son un nuevo tipo de stock ni generan reservas dobles; se registran con el ensamble base existente y transfieren insumos previamente registrados.
- Completar usa primero los lotes parciales compatibles de la misma categoría y las bases disponibles de la misma composición. No reutiliza componentes de premiaciones terminadas. El resto de insumos se toma del avance suelto. Si la composición no se puede cubrir, se pide confirmación y se registran exclusivamente los faltantes, sin descontar stock físico no asignado.
- Confirmación y cantidad se verifican bajo bloqueo del evento y revisión; una previsualización no guarda ni mueve stock. Los débitos anteriores pasan al lote nuevo con sus transferencias, y al eliminarlo se restauran las entradas consumidas. No se reescriben registros al desplegar.
- Los registros anteriores siguen siendo legibles y corregibles. Los nuevos se identifican con un campo opcional en el JSON existente; se eliminan y registran de nuevo para corregir. Si existen lotes incompatibles, se conservan y se solicita corregirlos antes de duplicar producción. No se altera el esquema SQL.

## Criterios de aceptación seleccionados
1. Feria de base: 264 premiaciones, 264 estrellas, 2.112 moños normales, 480 delgaditos, 528 lados, 264 rosetas, 264 botones.
2. Festival: 148 premiaciones, 48 estrellas, 384 moños normales, 224 delgaditos, 100 centros de 30 cm; 48 pares de tiras de 70 por defecto, 148 rosetas y 148 botones (incluye puestos sin estrella).
3. Un lote de 20 estrellas tomado del stock reduce exactamente 20 unidades del ensamble con la misma configuración.
4. Registrar rosetas sueltas y trasladarlas a un ensamble no genera un segundo descuento.
5. Dos registros concurrentes no pierden cambios; la operación de inventario queda en la misma transacción. La auditoría y los movimientos se escriben antes del commit.
6. Solicitudes de usuarios pendientes, rechazados, eliminados o sin email verificado no acceden a endpoints operativos.
7. Un empleado no puede completar/reabrir ni acceder a administración de usuarios o auditoría.
8. Una entrega incompleta requiere dos desafíos de confirmación y motivo escrito; la entrega queda en solo lectura.
9. No se almacena contraseña en PostgreSQL. La cuenta inicial la crea el supervisor con seed autenticado.

## Pendientes antes de uso empresarial real
Configurar Firebase y Supabase de la empresa, ejecutar pruebas manuales de registro/roles con Firebase real, definir una estrategia de backups y recuperación, instalar HTTPS/firewall y validar cuotas del proveedor. Una futura versión puede añadir WebSocket, limitador distribuido, asignación FIFO exacta del déficit, informes descargables y acceso offline con resolución de conflictos. El motor no calcula cantidades de rollos de cinta en metros porque ese dato no fue definido.
