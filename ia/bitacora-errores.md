# Bitácora técnica de errores

## 1. Instalación de dependencias en la raíz

**Problema detectado:** Una instalación inicial de Prisma, `csv-parse`, `dotenv` y `tsx` se ejecutó desde el directorio raíz del monorepo. NPM creó manifiestos y dependencias fuera de `backend/`; en otro intento, el prefijo relativo se resolvió desde el directorio `backend/` y produjo temporalmente `backend/backend/`.

**Causa raíz:** El directorio de trabajo del terminal cambió entre ejecuciones y se combinó con rutas de instalación relativas (`--prefix backend`).

**Decisión/Corrección aplicada:** Se eliminaron los manifiestos accidentales de la raíz y el contenido anidado `backend/backend`. Las dependencias se instalaron y declararon en `backend/package.json`, con su lockfile en `backend/package-lock.json`; Prisma CLI y `tsx` permanecen en `devDependencies`, sin actualizar Prisma fuera de la línea `^6.19.0`. El `node_modules/` de la raíz, creado durante el incidente, permanece como residuo local; no forma parte del paquete backend.

## 2. Fecha en formato legado

**Problema detectado:** `data/productos.csv`, fila 106, contiene `DateAdded=15/03/2026 10:00`, que no cumple UTC ISO 8601.

**Causa raíz:** El archivo de origen mezcla el formato UTC ISO 8601 habitual con una fecha local heredada sin zona horaria.

**Decisión/Corrección aplicada:** El importador reconoce explícitamente `DD/MM/YYYY HH:mm`, lo interpreta como UTC y lo normaliza a `2026-03-15T10:00:00Z`. La fila y la transformación se incluyen en `warnings.sanitizedRows` con tipo `legacy_date_normalized_to_utc`.

## 3. Colisión de UPC causada por padding

**Problema detectado:** La fila 32 trae `10433218194`; al aplicar padding a 12 dígitos se convierte en `010433218194`, que ya existe en la fila 24.

**Causa raíz:** El saneamiento de longitud hace coincidir dos registros de origen que tenían valores UPC textualmente distintos.

**Decisión/Corrección aplicada:** La primera versión del seed detenía el lote antes de iniciar la transacción para evitar una consolidación no autorizada. Tras aprobar el Product Owner Last-Write-Wins, se quitó ese bloqueo: ambos registros se agrupan bajo `010433218194`, gana la última fila válida (fila 32) y se conservan las dos filas originales en `warnings.sanitizedRows`. La fila 32 también permanece detallada en `warnings.sanitizedRows`.

## 4. Conteos reales del catálogo

**Problema detectado:** Los conteos de `data/productos.csv` no son 8 categorías y 20 subcategorías. La importación produce 7 valores de categoría y 21 pares compuestos categoría-subcategoría.

**Causa raíz:** El CSV contiene códigos vacíos, diferencias de mayúsculas (`lac` y `lac-yog`) y combinaciones cruzadas, como categoría `BEB` con subcategoría `LAC-LEC`. También hay filas donde falta uno de los dos códigos. El esquema conserva la relación compuesta tal como llega; cada par distinto se cuenta como una subcategoría.

**Decisión/Corrección aplicada:** No se modifica la fuente ni se inventan códigos. El importador persiste los valores crudos normalizados por espacios y reporta los conteos efectivos: 7 categorías distintas (incluyendo `""` y `lac`) y 21 pares compuestos. Esta discrepancia queda visible en el resumen de carga y no se presenta como 8/20.

## 5. Resolución ESM de Jest con NestJS 12

**Problema detectado:** La suite existente no llega a ejecutar sus pruebas: Jest falla al cargar `@nestjs/testing` con `Must use import to load ES Module`.

**Causa raíz:** La configuración actual de Jest intenta resolver como CommonJS un paquete ESM de NestJS 12 en el entorno Node 22 del proyecto.

**Decisión/Corrección aplicada:** Se resolvió en el ajuste ESM de la entrada #8. `backend/jest.config.ts` quedó compatible con Jest/ts-jest y los tests importan `jest` desde `@jest/globals`; el resultado quedó documentado y verificado en la entrada #8.

## 6. Arranque de Auth con `npm run start:dev`

**Problema detectado:** El primer intento desde la raíz terminó con `ENOENT` porque no hay `package.json` en el monorepo. Al iniciar desde el paquete backend, Nest compiló, pero Prisma falló con `P1012` al no encontrar `DATABASE_URL` durante `PrismaService.onModuleInit`.

**Causa raíz:** El script `start:dev` pertenece a `backend/package.json`, mientras que el terminal estaba en la raíz; además, Nest no cargaba el `.env` compartido en la raíz aunque la configuración de Prisma CLI sí lo hacía.

**Decisión/Corrección aplicada:** Ejecutar el script mediante `npm --prefix=/home/drcv/Documentos/prueba/paquete_candidato/backend run start:dev` evita depender del directorio actual. `backend/src/main.ts` carga el `.env` raíz con `dotenv` desde el directorio del paquete antes del bootstrap. Verificado con `npm run build`, `npx tsc --noEmit --pretty false` y el watch de Nest: `Found 0 errors` y `Nest application successfully started`.

## 7. Configuración de los probes de autenticación

**Problema detectado:** Los primeros probes no pudieron completar las llamadas HTTP: el script buscó `NEXT_PUBLIC_JWT_SECRET` en `backend/.env`, que no existe, y una prueba de `manager GET` colocó el JWT en el body en vez de `Authorization: Bearer`.

**Causa raíz:** El harness usó una ruta de entorno relativa al paquete incorrecta y no respetó la ubicación del token por método definida en el contrato.

**Decisión/Corrección aplicada:** Cargar `../.env` desde los probes ejecutados en `backend/` y enviar Bearer en GET. Las verificaciones posteriores dieron login `200` para ambos roles, `401` diferenciado para usuario inexistente y contraseña incorrecta, JWT sin `exp`, GET `200` para admin/manager y rechazo `401` al usar otro secreto. La guardia probada directamente dio `403 ForbiddenException` a `manager POST`.

## 8. Resolución ESM de Jest y transformación TypeScript

**Problema detectado:** Al activar ESM en Jest aparecieron tres errores sucesivos: `TS5098`/`TS5107` por `moduleResolution: Node`, `ReferenceError: exports is not defined` al emitir CommonJS dentro del entorno ESM y `ReferenceError: jest is not defined` en los tests nuevos.

**Causa raíz:** NestJS 12 publica módulos ESM; la configuración inicial de ts-jest usaba resolución legacy y luego NodeNext emitía según el `package.json` CommonJS. Los tests ESM tampoco reciben los globals de Jest automáticamente.

**Decisión/Corrección aplicada:** `backend/jest.config.ts` usa `extensionsToTreatAsEsm`, `useESM: true`, `module: ESNext` y `moduleResolution: Bundler`, además del mapper de extensiones `.js`. Los tests importan `jest` desde `@jest/globals`. Verificado con `npm test -- --runInBand`: 4 suites y 10 tests pasan.

## 9. Importador HTTP fuera de `rootDir` de Nest

**Problema detectado:** El primer build al añadir `POST /load` falló con `TS6059`: la aplicación Nest intentaba importar `backend/prisma/seed.ts`, fuera de `rootDir: ./src`.

**Causa raíz:** El seed CLI contenía directamente la implementación y se importó desde un servicio Nest compilado solo desde `src/`.

**Decisión/Corrección aplicada:** La lógica compartida se movió a `backend/src/load/catalog-importer.ts`; `backend/prisma/seed.ts` quedó como wrapper CLI y `LoadService` importa el módulo de `src`. Así ambos caminos comparten parser/transacción sin ampliar `rootDir`. Verificado con `npm run build` y `/load` HTTP `201`.

## 10. Fecha ISO con día imposible en carga HTTP

**Problema detectado:** La primera petición a `POST /load` respondió `500` en la fila 101: `2026-02-30T10:00:00Z` no es una fecha de calendario válida.

**Causa raíz:** El CSV contiene una fecha ISO sintácticamente correcta pero con un día que desborda febrero; el parser estricto la rechazaba.

**Decisión/Corrección aplicada:** El importador normaliza desbordamientos de calendario con UTC (`2026-02-30T10:00:00Z` a `2026-03-02T10:00:00Z`) y añade la fila 101 a `warnings.sanitizedRows` con tipo `invalid_calendar_date_normalized_to_utc`. Valores fuera de rangos básicos de mes/hora/minuto/segundo siguen rechazándose. Verificado con `POST /load` `201`, 120 filas, 7 categorías, 21 pares compuestos, 117 productos, 2 usuarios y 3 grupos de UPC consolidados.

## 11. Comandos/probes desde la raíz del monorepo

**Problema detectado:** Durante las verificaciones, `npm run build` desde la raíz y probes con rutas relativas como `../.env` fallaron con `ENOENT`; no existe `package.json` raíz y la ruta `../.env` depende del cwd.

**Causa raíz:** El backend vive en `backend/`, pero el terminal de VS Code estaba en la raíz y las pruebas manuales dependían de rutas relativas.

**Decisión/Corrección aplicada:** Ejecutar scripts con `npm --prefix=/home/drcv/Documentos/prueba/paquete_candidato/backend ...` y leer `.env` con su ruta absoluta en probes externos. Las validaciones finales pasaron: build, 10/10 tests, health `200`, listado de categorías/productos `200`, lectura de categoría vacía, rechazo manager `403` y CRUD admin create/detail/patch/delete `201/200/200/201`.

## 12. Docker Compose y build del backend

**Problema detectado:** El Compose original solo tenía un healthcheck PostgreSQL (`pg_isready`) y no contenía un servicio backend al que aplicar el check HTTP de HU-E2. Además, el repositorio no tenía Dockerfile para el backend.

**Causa raíz:** La configuración Docker se había limitado a la base de datos; la API se ejecutaba manualmente en el host, por lo que un check a `/health` no podía asociarse coherentemente a ningún contenedor.

**Decisión/Corrección aplicada:** Se conservó `pg_isready` para el servicio `db`, se añadió el servicio `backend` con hostname interno `db`, dependencia `service_healthy`, CSV montado en solo lectura y healthcheck Node contra `http://127.0.0.1:3000/health`. Se añadió `backend/Dockerfile` para `npm ci`, generación Prisma, build y migración al iniciar; `.dockerignore` reduce el contexto. README documenta Docker completo y backend local. Verificado con `docker compose config`, `git diff --check` y `docker compose build backend`, todos exitosos. El daemon no tiene plugin Buildx y usó el builder clásico; `npm ci` informó vulnerabilidades altas en dependencias del lockfile, pero no bloqueó generación ni compilación y no se ejecutó una actualización forzada.

## 13. Integración del frontend Next.js

**Problema detectado:** `frontend/` existía vacío y no había aplicación que consumiera el contrato del backend. La plantilla generada ignoraba inicialmente todos los archivos `.env*`, lo que habría excluido también la plantilla pública requerida.

**Causa raíz:** El scaffold Next.js aún no se había creado; su `.gitignore` usa la regla amplia `.env*`.

**Decisión/Corrección aplicada:** Se generó Next App Router con TypeScript/Tailwind, se configuró el servidor de desarrollo en `3001` y se añadió `!.env.example` para versionar solo la plantilla sin secretos. Se implementaron cliente API centralizado con secreto/header y token dual, decodificación local del JWT, login, catálogo, selector dependiente, CRUD y confirmación de borrado. La verificación previa confirmó las rutas/campos del backend y `origin: true` en CORS; no hubo discrepancia contractual. `npm --prefix frontend run build` pasó. La variable `NEXT_PUBLIC_JWT_SECRET` es visible en el bundle/cliente, desviación insegura aceptada explícitamente por el contrato de la prueba; `.env.local` está ignorado y contiene un placeholder que debe reemplazarse por el valor local compartido antes de probar login.

## 14. ESLint React en efectos del frontend

**Problema detectado:** La primera ejecución de `npm --prefix frontend run lint` reportó `react-hooks/set-state-in-effect` en la protección de sesión, carga de detalle y selector dependiente. Tras corregir esos casos, detectó también una llamada indirecta al loader que actualizaba estado de forma síncrona.

**Causa raíz:** El scaffold aplica una regla estricta que prohíbe actualizaciones síncronas de estado dentro de efectos y funciones invocadas directamente desde ellos.

**Decisión/Corrección aplicada:** La sesión ahora usa `useSyncExternalStore` sobre `localStorage`; el usuario se deriva del payload. El detalle empieza en estado de carga y se reinicia por `key`; el estado de subcategorías cargadas se deriva del código elegido y los resets ocurren en el evento de cambio. La carga inicial realiza cambios de estado solo en handlers de promesa cancelables. Verificado con `npm --prefix frontend run lint` y `npm --prefix frontend run build`, ambos exitosos.

## 15. Redirección de la ruta raíz Next.js

**Problema detectado:** Al pedir `/`, Next dev respondió `307` por `redirect('/products')` pero registró `Could not validate instant` con causa `NEXT_REDIRECT` durante el prerender de la ruta raíz.

**Causa raíz:** La excepción de control de flujo `redirect()` entró en conflicto con la validación de prerender/Cache Components habilitada por el scaffold Next.js 16.

**Decisión/Corrección aplicada:** Se reemplazó el redirect de servidor por `router.replace('/products')` en `frontend/app/page.tsx`. Se verificó con `npm --prefix frontend run lint` y `npm --prefix frontend run build`, ambos exitosos; el build Next.js 16 prerenderizó `/` como contenido estático sin registrar `NEXT_REDIRECT`.

## 16. Edición de productos sin perder la posición del listado

**Problema detectado:** Al editar un producto de una fila inferior, el formulario aparecía antes de la tabla y obligaba a desplazarse hacia arriba.

**Causa raíz:** `ProductForm` se renderizaba dentro del flujo normal de `ProductsPage`, antes de la sección del listado.

**Decisión/Corrección aplicada:** El formulario de alta y edición ahora se presenta en un diálogo flotante sobre el listado, con scroll interno para pantallas pequeñas. Se puede cerrar con Escape o clic en el fondo, excepto mientras se guarda. La lista permanece en su posición. Verificado con `npm --prefix frontend run lint` y `npm --prefix frontend run build`, ambos exitosos.

## Regla operativa continua

Cada error nuevo de compilación, validación, pruebas o integración en backend o frontend se registra aquí antes de cerrar la tarea. Cada entrada debe indicar **Problema detectado → Causa raíz → Decisión/Corrección aplicada**, distinguir correcciones aplicadas de pendientes y anotar el comando/check que confirmó el resultado.