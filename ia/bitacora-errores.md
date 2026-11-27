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

**Decisión/Corrección aplicada:** La primera versión del seed detenía el lote antes de iniciar la transacción para evitar una consolidación no autorizada. Tras aprobar el Product Owner Last-Write-Wins, se quitó ese bloqueo: ambos registros se agrupan bajo `010433218194`, gana la última fila válida (fila 32) y se conservan las dos filas originales en `warnings.consolidatedDuplicateUpcs`. La fila 32 también permanece detallada en `warnings.sanitizedRows`.

## 4. Conteos reales del catálogo

**Problema detectado:** Los conteos de `data/productos.csv` no son 8 categorías y 20 subcategorías. La importación produce 7 valores de categoría y 21 pares compuestos categoría-subcategoría.

**Causa raíz:** El CSV contiene códigos vacíos, diferencias de mayúsculas (`lac` y `lac-yog`) y combinaciones cruzadas, como categoría `BEB` con subcategoría `LAC-LEC`. También hay filas donde falta uno de los dos códigos. El esquema conserva la relación compuesta tal como llega; cada par distinto se cuenta como una subcategoría.

**Decisión/Corrección aplicada:** No se modifica la fuente ni se inventan códigos. El importador persiste los valores crudos normalizados por espacios y reporta los conteos efectivos: 7 categorías distintas (incluyendo `""` y `lac`) y 21 pares compuestos. Esta discrepancia queda visible en el resumen de carga y no se presenta como 8/20.

## 5. Resolución ESM de Jest con NestJS 12

**Problema detectado:** La suite existente no llega a ejecutar sus pruebas: Jest falla al cargar `@nestjs/testing` con `Must use import to load ES Module`.

**Causa raíz:** La configuración actual de Jest intenta resolver como CommonJS un paquete ESM de NestJS 12 en el entorno Node 22 del proyecto.

**Decisión/Corrección aplicada:** Pendiente. No se alteró la configuración de pruebas durante la implementación de Prisma/importador. Resolver al añadir las pruebas de los módulos del backend, configurando Jest/ts-jest para ESM o adoptando una estrategia de ejecución compatible, y registrar aquí el resultado.

## 6. Arranque de Auth con `npm run start:dev`

**Problema detectado:** El primer intento desde la raíz terminó con `ENOENT` porque no hay `package.json` en el monorepo. Al iniciar desde el paquete backend, Nest compiló, pero Prisma falló con `P1012` al no encontrar `DATABASE_URL` durante `PrismaService.onModuleInit`.

**Causa raíz:** El script `start:dev` pertenece a `backend/package.json`, mientras que el terminal estaba en la raíz; además, Nest no cargaba el `.env` compartido en la raíz aunque la configuración de Prisma CLI sí lo hacía.

**Decisión/Corrección aplicada:** Ejecutar el script mediante `npm --prefix=/home/drcv/Documentos/prueba/paquete_candidato/backend run start:dev` evita depender del directorio actual. `backend/src/main.ts` carga el `.env` raíz con `dotenv` desde el directorio del paquete antes del bootstrap. Verificado con `npm run build`, `npx tsc --noEmit --pretty false` y el watch de Nest: `Found 0 errors` y `Nest application successfully started`.

## 7. Configuración de los probes de autenticación

**Problema detectado:** Los primeros probes no pudieron completar las llamadas HTTP: el script buscó `NEXT_PUBLIC_JWT_SECRET` en `backend/.env`, que no existe, y una prueba de `manager GET` colocó el JWT en el body en vez de `Authorization: Bearer`.

**Causa raíz:** El harness usó una ruta de entorno relativa al paquete incorrecta y no respetó la ubicación del token por método definida en el contrato.

**Decisión/Corrección aplicada:** Cargar `../.env` desde los probes ejecutados en `backend/` y enviar Bearer en GET. Las verificaciones posteriores dieron login `200` para ambos roles, `401` diferenciado para usuario inexistente y contraseña incorrecta, JWT sin `exp`, GET `200` para admin/manager y rechazo `401` al usar otro secreto. La guardia probada directamente dio `403 ForbiddenException` a `manager POST`.

## Regla operativa continua

Cada error nuevo de compilación, validación, pruebas o integración en backend o frontend se registra aquí antes de cerrar la tarea. Cada entrada debe indicar **Problema detectado → Causa raíz → Decisión/Corrección aplicada**, distinguir correcciones aplicadas de pendientes y anotar el comando/check que confirmó el resultado.