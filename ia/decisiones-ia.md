# Auditoría de decisiones sobre código generado por IA

Este documento distingue qué propuestas se conservaron, cuáles requirieron ajustes y cuáles se descartaron. Las referencias se limitan a la bitácora técnica, los prompts versionados, el código del repositorio y el historial Git.

## Backend y datos

| # | Qué propuso la IA | Decisión | Por qué | Evidencia |
|---|---|---|---|---|
| 1 | Instalar Prisma, `csv-parse`, `dotenv` y `tsx` desde la raíz | **Descartado** | El flujo inicial produjo manifiestos fuera de `backend/` y un directorio temporal `backend/backend/`. Las dependencias válidas quedaron declaradas en `backend/package.json`. | Bitácora #1 |
| 2 | Detener la carga ante colisiones UPC | **Modificado** | Se aprobó consolidación por Last-Write-Wins: gana la última fila válida y los grupos consolidados se incluyen en `warnings`. | Bitácora #3; prompt `ia/prompts/03-cierre-reglas-prisma-seed.md`; commits `391426c`, `e245c05` |
| 3 | Asumir 8 categorías y 20 subcategorías | **Descartado** | La inspección real del CSV produjo 7 categorías distintas y 21 pares categoría-subcategoría. Se conservaron los datos reales sin inventar códigos. | Bitácora #4; commit `e245c05` |
| 4 | Usar directamente el formato heredado del CSV | **Modificado** | `DD/MM/YYYY HH:mm` se interpreta como UTC y se normaliza a ISO 8601; la transformación queda registrada en advertencias. | Bitácora #2; commit `e245c05` |
| 5 | Rechazar fechas ISO con desbordamiento de calendario | **Modificado** | Los desbordamientos válidos se normalizan a UTC, por ejemplo `2026-02-30T10:00:00Z` a `2026-03-02T10:00:00Z`; rangos básicos inválidos siguen rechazándose. | Bitácora #10; commit `bed2c60` |
| 6 | Mantener la implementación del importador en `prisma/seed.ts` | **Modificado** | La lógica compartida pasó a `backend/src/load/catalog-importer.ts`; `prisma/seed.ts` quedó como wrapper CLI y `LoadService` reutiliza el importador sin ampliar `rootDir`. | Bitácora #9; implementación en `b832603`, documentación previa en `bed2c60` |
| 7 | Configurar Jest en CommonJS | **Modificado** | NestJS 12 y el entorno ESM exigieron configuración específica para Jest/ts-jest e imports desde `@jest/globals`. | Bitácoras #5 y #8; `backend/jest.config.ts`; implementación en `b832603`, documentación ESM en `bed2c60` |
| 8 | Colocar el JWT en el body durante lecturas | **Descartado** | El contrato exige `Authorization: Bearer <token>` en las peticiones `GET`; el body se reserva para mutaciones. | Bitácora #7; `ia/prompts/05-modulo-auth-guardia-dual.md`; implementación `dd1f916`, alineación del prompt `731cadc` |
| 9 | Docker Compose limitado a PostgreSQL | **Modificado** | Se añadió el servicio backend, su Dockerfile, dependencia respecto de PostgreSQL saludable y healthcheck HTTP sobre `/health`. | Bitácora #12; commit `8f550be` |
| 10 | Actualizar masivamente dependencias para eliminar vulnerabilidades | **Descartado** | La actualización masiva no era necesaria: las vulnerabilidades no bloqueaban la generación, compilación ni pruebas, y forzar cambios podía alterar el lockfile y romper la compatibilidad con Prisma. | Bitácora #12; commit `8f550be` |

## Frontend

| # | Qué propuso la IA | Decisión | Por qué | Evidencia |
|---|---|---|---|---|
| 11 | El Prompt 07 inicial | **Modificado** | Se verificó contra los controllers y DTOs reales y se completaron puertos, rutas protegidas, token dual, auditoría y exclusión del UPC propio al editar. | `ia/prompts/07-Frontend-en-Next.js.md`; Bitácora #13; commit `e3ba710` |
| 12 | Identidad visual con azul, dorado, escudo y tipografía serif | **Descartado** | No correspondía a la tienda sencilla ni al alcance visual de la prueba. Prevaleció el sistema sobrio solicitado: neutros, acento azul y semánticos. | `ia/prompts/07-Frontend-en-Next.js.md`; commit `2de31e2` |
| 13 | `.gitignore` que excluye todos los archivos `.env*` | **Modificado** | Se mantuvo la protección de secretos locales y se añadió `!.env.example` para versionar la plantilla. | Bitácora #13; commit `2de31e2` |
| 14 | Usar `setState` dentro de efectos | **Modificado** | ESLint rechazó las actualizaciones síncronas. La sesión usa `useSyncExternalStore`; los cambios derivados se resolvieron con estado derivado y eventos. | Bitácora #14; commit `2de31e2` |
| 15 | Redirigir `/` mediante `redirect('/products')` | **Modificado** | `NEXT_REDIRECT` entraba en conflicto con el prerender. Se sustituyó por `router.replace('/products')` en un componente cliente y se confirmó con lint/build. | Bitácora #15; `frontend/app/page.tsx`; commit `2de31e2` |
| 16 | Exponer `NEXT_PUBLIC_JWT_SECRET` al navegador | **Aceptado** | El contrato lo exige expresamente. Se conserva como desviación aceptada y el valor real se mantiene fuera del repositorio. | Bitácora #13; `frontend/.env.example`; `ia/prompts/07-Frontend-en-Next.js.md` |
| 17 | Mostrar el formulario de producto en el flujo de página antes del listado | **Modificado** | Editar desde una fila inferior obligaba a desplazarse al inicio. El formulario ahora es un diálogo flotante con scroll interno, para conservar la posición del catálogo. | Bitácora #16; `frontend/components/ProductForm.tsx`; `frontend/app/products/page.tsx` |

## Prompts 01 a 05

| # | Qué propuso la IA | Decisión | Por qué | Evidencia |
|---|---|---|---|---|
| P1 | NestJS, Prisma, PostgreSQL y Next.js en un monorepo con Nest en `3000` y Next en `3001` | **Aceptado** | La estructura y los puertos se ajustaron al contrato obligatorio y al monorepo implementado. | `ia/prompts/01-contexto-arquitectura.md`; commits `93a00db`, `a817091` |
| P2 | Jerarquía de categorías, subcategorías y productos con UPC `BIGINT` serializado como cadena | **Aceptado** | La jerarquía y la clave compuesta fueron adoptadas; `upcCode` quedó como `BigInt @unique` y se comprobó en el esquema real. | `ia/prompts/02-arquitectura-y-datos.md`; `backend/prisma/schema.prisma`; commit `e245c05` |
| P3 | Seed idempotente con saneamiento y consolidación Last-Write-Wins | **Modificado** | Se conservó la carga idempotente y el saneamiento, pero los conteos reales, la normalización de fechas y el desbordamiento de calendario quedaron documentados y corregidos. | `ia/prompts/03-cierre-reglas-prisma-seed.md`; Bitácoras #2, #3, #9 y #10; commit `e245c05` |
| P4 | API backend con autenticación dual, carga HTTP, salud y filtro global | **Aceptado** | Las rutas, la ubicación del token por método y las reglas de rol quedaron implementadas y verificadas en probes y pruebas unitarias. | `ia/prompts/04-consolidacion-seed-y-api-backend.md`; Bitácoras #7 y #11; commits `dd1f916`, `b832603` |
| P5 | Prompt inicial de autenticación alineado al contrato especial del Product Owner | **Modificado** | El prompt se ajustó con el contrato concreto: login por GET, `X-Jwt-Secret`, `Authorization` en GET, `token` en mutaciones y permisos por rol. | `ia/prompts/05-modulo-auth-guardia-dual.md`; Bitácora #7; commits `731cadc`, `dd1f916` |

## Aprendizaje general

La IA produjo una arquitectura plausible, pero varias propuestas dependían de datos o configuraciones que debía verificar. Contrasté el CSV, el esquema Prisma, el contrato HTTP y el estado real de Git antes de aceptar o rechazar cada decisión. El criterio humano fue decisivo para ajustar colisiones UPC, fechas, conteos, ESM, Docker y prerender. Solo se consideró válida una propuesta cuando lint, build, tests, healthcheck o probes HTTP demostraron su funcionamiento.