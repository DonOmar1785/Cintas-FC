# Cintas FC | Premiaciones

Sistema web mobile-first de producción e inventario. Primera entrega del código fuente:
eventos, cálculos de materiales, lotes, stock global, rosetas, Kardex, autenticación, permisos y auditoría.
Incluye el logotipo oficial suministrado por Cintas FC. No incluye credenciales ni datos reales.

## 1. Abrir desde Visual Studio Code (Windows)

1. Descomprime el ZIP. Abre **la carpeta Cintas-FC**, no solo frontend.
2. Instala Node.js 22 LTS (22.12 o posterior) o 24 LTS y Git. Docker Desktop es opcional.
3. En VS Code abre Terminal > Nueva terminal. Ejecuta desde la raíz:

```powershell
node -v
npm -v
npm ci
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

No ejecutes aún `npm run dev`: primero debes configurar Firebase y PostgreSQL.
El archivo ZIP no contiene node_modules; npm ci instala las dependencias desde package-lock.json.

## 2. Firebase Authentication

1. En https://console.firebase.google.com crea tu proyecto Cintas FC.
2. Agrega una aplicación **Web**. Copia apiKey, authDomain, projectId y appId a `frontend/.env`, en sus variables VITE_FIREBASE_*. La configuración web identifica el proyecto y no es la clave privada.
3. En Authentication > Sign-in method, habilita Correo electrónico/contraseña.
4. Configura dominios autorizados: localhost (para desarrollo) y el dominio HTTPS real cuando publiques. Configura la política de contraseñas del proveedor para exigir al menos 12 caracteres; el endpoint de registro también lo exige.
5. En configuración del proyecto > Cuentas de servicio, genera una clave privada de Firebase Admin y guárdala **fuera del proyecto**, en una ubicación a la que solo tú tengas acceso. Nunca la compartas ni la subas a GitHub.
6. En `backend/.env`, coloca FIREBASE_PROJECT_ID y GOOGLE_APPLICATION_CREDENTIALS con la ruta absoluta al JSON (en Windows, usa barras / y comillas si hay espacios), por ejemplo:
   `GOOGLE_APPLICATION_CREDENTIALS="C:/Users/TuUsuario/privado/firebase-service-account.json"`.
7. Activa las protecciones y cuotas disponibles en tu plan contra abuso de Firebase Auth. El endpoint público de solicitud del backend está limitado a 5 intentos por IP cada 10 minutos por instancia, pero no controla globalmente las llamadas directas al proveedor de autenticación. Una cuenta creada directamente en Firebase no obtiene un perfil ni permisos operativos.

## 3. PostgreSQL en Supabase (recomendado)

1. En https://supabase.com crea un proyecto. Guarda la contraseña de la base.
2. Abre Connect y copia la cadena de conexión PostgreSQL del **Session pooler** si tu red no admite IPv6 directo. Ajusta la contraseña y codifica caracteres especiales de la contraseña dentro de la URL.
3. En `backend/.env` configura DATABASE_URL y DATABASE_SSL=true. Si necesitas un certificado CA específico, configura DATABASE_CA con su PEM escapado. No desactives la validación de certificados en producción.
4. Desde la raíz:

```powershell
npm run db:migrate
```

El script aplica database/001_init.sql. No pegues contraseñas en SQL ni uses el anon/service_role key en el cliente. No expongas los esquemas identidad, produccion ni inventario por la Data API de Supabase. El proyecto usa PostgreSQL mediante el backend, no el SDK de Supabase desde el navegador. Revisa las condiciones y cuotas del plan gratuito antes de cargar datos reales.

### Alternativa: PostgreSQL local con Docker

Solo para desarrollo. Copia el archivo raíz y cambia POSTGRES_PASSWORD:

```powershell
Copy-Item .env.example .env
docker compose up -d postgres
```

Actualiza DATABASE_URL de backend/.env con **la misma contraseña**. DATABASE_SSL=false únicamente en local. Ejecuta npm run db:migrate. La base queda enlazada a 127.0.0.1.

## 4. Ejecutar y crear el primer supervisor

```powershell
npm run dev
```

Se inician tres procesos NestJS y el sitio React:

- Frontend: http://127.0.0.1:5173
- Identidad y auditoría: 127.0.0.1:3001
- Producción y eventos: 127.0.0.1:3002
- Inventario general y rosetas: 127.0.0.1:3003

Vite redirige /api/ al servicio correspondiente. Los puertos internos no se abren a la red. Abre la dirección del frontend en tu navegador.
Desde la página crea tu cuenta con tu nombre y correo, o crea una cuenta manualmente en Firebase Authentication. Verifica el correo con el enlace recibido. Aunque el estado sea pendiente, en VS Code abre otra terminal y escribe en backend/.env:

```dotenv
SUPERVISOR_EMAIL=tu-correo@ejemplo.com
SUPERVISOR_NAME=Omar Esteban Hernández Gil
```

Ejecuta:

```powershell
npm run seed:supervisor
```

Cierra sesión y vuelve a iniciar sesión. El seed solo permite un supervisor inicial; no hay endpoint que permita asignar ese rol. En el módulo Equipo, podrás aprobar solicitudes verificadas, subir empleados a jefe y revocar accesos.

## 5. Usar la aplicación

- **Eventos**: pulsa Nuevo evento; selecciona feria, festival o personalizado. La creación por defecto calcula las cantidades del taller y permite elegir separadamente el cartón 11/13 doble lujo de campeonatos y pecheras tricolor. Revisa/expande cada ítem para personalizar dimensiones y componentes. Las finalistas requieren centro blanco de 25 cm, independientemente del color general elegido. Si hay una excepción, expande el ítem y activa «Excepción al centro blanco de 25 cm». Las ferias y festivales activos anteriores recalculan sus centros pendientes sin reescribir el stock ni los avances; los eventos cerrados conservan su regla histórica.
- **Por hacer**: cada grupo de insumos (moños normales y delgaditos, centros, lados, etc.) muestra Hay que hacer / Se han hecho / Faltan por hacer y los sobrantes. Pulsa + en la fila del color/tamaño para registrar insumos sueltos; se actualiza el avance del evento y la reserva del inventario.
- **Roseta y botón obligatorios**: toda premiación (con o sin estrella) reserva una roseta del tipo y color configurados y un botón genérico. Las cintas sin estrella no requieren moños, base, tapa ni tiras superiores.
- **Parte superior de las estrellas**: por defecto se reserva un par de tiras de 70 del color correspondiente, también en festivales (las cintas sin estrella no llevan). En la configuración del ítem, selecciona Espuma o Cartón con pita para reemplazar las tiras; se cuenta una unidad genérica de la alternativa elegida. El cartón con pita es un insumo separado del cartón base y la tapa.
- **Lados y centros (regla actual)**: cada lado tiene el tamaño del centro (25, 30 o medida personalizada) y su propio color. Solo Pecheras Tricolor requieren lados anchos de 25 cm; Asnales Tricolor usan lados normales. Moradas Asnales y Moradas Campeonatos usan centro blanco de 25 cm aunque se elijan centros del color respectivo. Los materiales se distinguen por tamaño, color y ancho, también en inventario general. Los lotes muestran una descripción propia.
- **Registro del avance**: cantidad vacía para registros nuevos; se debe seleccionar expresamente Fabricado/recibido en el evento o Sacado del inventario general. Completar todos rellena el máximo pendiente (en un lote, marca sus componentes completos); los lotes parciales ya registrados se terminan editando el registro existente. El servidor, dentro de la transacción y con el evento bloqueado, rechaza cualquier exceso nuevo y las asignaciones físicas sin stock suficiente. Los saldos disponibles después de reservas pueden seguir siendo negativos.
- **Asignar ingresos**: después de ingresar materiales sueltos se pregunta a qué eventos pendientes asignarlos, si hay existencias físicas. Se pueden repartir entre eventos o cerrar y dejar el material en stock. El botón Asignar a evento de la tarjeta permite hacerlo más tarde. La asignación registra avance GLOBAL y reduce simultáneamente el saldo físico y la reserva, sin contabilizar el ingreso otra vez. Ejemplo: 0 físicas / 70 pendientes = -70; ingreso de 71 = disponible 1; asignación de 70 = físico 1 / pendiente 0 / disponible 1.
- **Compatibilidad de medidas**: en las ferias activas, el cálculo de los lotes anteriores usa la medida y categoría documentadas en su registro original; conserva cantidades, fechas, autor y débitos. Los lados sueltos anteriores sin medida solo se proyectan a una variante si es inequívoca; si es ambigua quedan visibles para corregirlos, no se inventa un tamaño. Se conservan las claves físicas antiguas y los registros de Kardex. La actualización no ejecuta SQL ni borra o vuelve a crear eventos.
- **Actualización de eventos existentes**: en eventos activos se recalculan las reservas con las nuevas reglas; si la roseta no estaba definida, se usa el primer tipo válido del pedido (si no hay, Corriente en festival y Americana en los demás). Los registros de avance existentes conservan su cobertura real; un lote que antes estaba completo puede requerir componentes nuevos. Los eventos cerrados conservan sus cálculos anteriores hasta reabrirse. No se necesita una migración SQL ni modificar credenciales.
- **Por hacer → Estrellas**: registra bases por color, cartón, un lujo/doble lujo y combinación de moños, desde el evento o el inventario de ensambles. Los moños y cartones ya registrados se incorporan sin duplicarse. El progreso incluye las estrellas de los lotes antiguos y las de premiaciones terminadas.
- **Completadas**: registra únicamente premiaciones al 100% con +1 o +X. Se reutilizan materiales sueltos, estrellas compatibles y lotes parciales anteriores. Si faltan insumos o estrellas base, se pide confirmación antes de autorrellenar solo lo faltante como fabricado/recibido en el evento. Para sacar existencias físicas, regístralas primero en Por hacer; no se descuenta stock automáticamente al autorrellenar.
- **Por hacer → Registros de turno**: conserva las correcciones y recuperación de registros anteriores. Los nuevos registros de estrellas y completadas se corrigen eliminando y volviendo a registrar. Al eliminar una completada, se restauran los materiales previamente registrados y se retira la cobertura añadida por el autorrelleno.
- **Inventario general**: registra tanto materias sueltas como piezas ensambladas con sus características exactas. Al registrar un lote en un evento, selecciona Tomar del inventario general para descontarlo. Si estás fabricando una pieza a partir del stock global, en el registro de ensamble marca Fabricar con insumos del inventario. En otros casos el registro de taller significa que el elemento ya está disponible físicamente en el evento; no inventa una salida del stock general.
- **Reservas de inventario (todos los insumos, incluidas rosetas)**: al crear o editar un evento se reserva automáticamente lo que queda por hacer. Saldo disponible = existencias registradas − insumos pendientes de todos los eventos activos; puede ser negativo para cualquier insumo. El avance directo de taller reduce la reserva sin generar una salida física; tomar un insumo suelto o ensamble del inventario general sí genera una salida física. Por ejemplo: 20 rosetas registradas − 50 pendientes = −30; 20 estrellas terminadas recibidas directamente dejan 30 pendientes y saldo −10. Si se utilizaron las 20 rosetas ya registradas, se descuentan efectivamente del inventario y el déficit sigue siendo 30. No registres una recepción directa también como ingreso al stock general. El Kardex conserva movimientos físicos, no reservas calculadas. Las reservas se liberan al completar/eliminar el evento y se recalculan al reabrirlo. Se conservan movimientos anteriores; cualquier saldo negativo previo se muestra como déficit histórico del saldo registrado.
- **Cambios de configuración**: editar dimensiones o colores incompatibles exige confirmación. Los registros incompatibles dejan de cubrir la entrega, pero conservan el historial. Recuperar devuelve al inventario general una pieza físicamente disponible usando su configuración original. Eliminar un registro se entiende como corrección de la asignación y revierte el stock asignado.
- **Completar**: jefe o supervisor; si faltan materiales o ensamblajes, dos confirmaciones y motivo obligatorio. Se conserva una instantánea de los faltantes. Solo el supervisor puede reabrir y queda evidencia histórica.
- **Historial**: jefe y supervisor pueden consultar los cambios. Las entradas de auditoría y Kardex tienen triggers que impiden UPDATE/DELETE desde la aplicación.
- **PWA**: en un despliegue HTTPS, el navegador puede ofrecer instalación. El modo offline no está implementado: los inventarios requieren conexión para evitar cambios sin sincronizar.

## 6. Pruebas y compilación

```powershell
npm test
npm run build
```

La prueba de integración requiere una base **desechable y exclusiva para pruebas** denominada cintas_test, no la producción:

```powershell
$env:TEST_DATABASE_URL = "postgresql://usuario:clave@127.0.0.1:5432/cintas_test"
npm run test:integration
```

Las pruebas de dominio validan totales, excepciones, espuma, componentes y sobrantes. La integración utiliza PostgreSQL real y simula la verificación de Firebase solo en el proceso de pruebas; comprueba transacciones, concurrencia, restauración, finalización y permisos HTTP sin utilizar credenciales reales.

## 7. Arquitectura y despliegue

Frontend React/Vite/TypeScript/Tailwind, separado de tres aplicaciones NestJS que se ejecutan independientemente, con dominios, casos de uso, puertos de salida e implementaciones PostgreSQL/Firebase.

```
frontend/       UI y cliente REST
backend/src/
  identidad-auditoria/   identidad, solicitudes, roles, historial
  produccion-eventos/    eventos, dominio de fórmulas, triple inventario
  inventario/            saldos, ensambles, Kardex
  shared/                unidad de trabajo, autenticación y auditoría transversal
database/       scripts SQL
docs/           especificación, decisiones y backlog
deploy/         ejemplo proxy HTTPS
```

**Decisión transaccional:** los tres procesos comparten una base PostgreSQL con esquemas separados. La producción llama al puerto de movimientos mediante el adaptador PostgreSQL dentro de la misma unidad de trabajo. No se comunica por HTTP para descontar y devolver stock; de otro modo los commits separados permitirían descuadres. Es una arquitectura de servicios con persistencia transaccional compartida, no microservicios con DB físicamente independientes. No necesita broker para funcionar.

Compila con npm run build. En producción cada proceso se puede iniciar por separado desde la raíz: npm run start:identity -w backend, npm run start:production -w backend, npm run start:inventory -w backend. Servir frontend/dist mediante proxy HTTPS con fallback de SPA y enrutar /api/identity, /api/production y /api/inventory a los procesos. deploy/nginx.example.conf es una plantilla que requiere dominio/certificados configurados. Mantén los servicios detrás del proxy o una red privada; revisa el plan de hosting que elijas y sus precios actuales. Para confirmar entregas excepcionales la instancia de producción firma un desafío de cinco minutos, ligado a usuario y revisión del evento; inicialmente usa una instancia. Antes de escalar a varias instancias, usa secreto distribuido persistente y rate limits compartidos.

## 8. Seguridad y pendientes de puesta en producción

- Firebase Admin valida JWT firmado, expiración y revocación; se consulta rol/estado de DB en cada endpoint operativo y se exige correo verificado.
- Backend deniega por defecto. Solo salud y solicitud de registro son públicos; /me requiere token. Las rutas y botones del frontend son una segunda capa de UX, no la autorización real.
- Validación Zod de cuerpos, límites de tamaño y cantidad, SQL parametrizado, rate limiting, CORS acotado, Helmet y respuestas API no-store.
- En producción: TLS hacia PostgreSQL y HTTPS al navegador; Firebase real (sin emulador). Configura firewall/proxy en infraestructura, backups, MFA/seguridad de la cuenta administrativa, restricciones de proveedor y alertas. El rate limit de aplicación es por instancia; endurece el perímetro con un limitador persistente/gateway y revisa acceso DB de mínimo privilegio. No otorgues acceso directo al esquema al navegador.
- Los registros no incluyen contraseñas. El seed opera con credenciales locales. El supervisor no puede autoeliminarse ni asignar nuevos supervisores desde el sistema.
- **Antes de usar datos reales:** probar Firebase real, correo, aprobación y despliegue HTTPS con tus propios proyectos y realizar una revisión de seguridad; no se ha realizado pentest ni auditoría externa. No hay promesa de seguridad absoluta.
- Ver docs/DECISIONES.md para alcance, limitaciones y criterios de aceptación.
