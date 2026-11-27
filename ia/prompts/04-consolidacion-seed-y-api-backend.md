# Prompt 04 — Resolución de Colisión por Padding en Seed e Implementación de API Backend

## Decisión sobre Anomalías Detectadas en Ejecución
Durante la validación previa a la transacción en `backend/prisma/seed.ts`, se detectaron dos hallazgos adicionales en `data/productos.csv`:
- Una fecha en formato legado (`15/03/2026 10:00`), normalizada deterministamente a UTC ISO 8601 (`2026-03-15T10:00:00Z`).
- Una colisión generada al rellenar el UPC de 11 dígitos de la fila 32 (`10433218194` → `010433218194`), el cual coincide con el UPC completo de la fila 24.

**Decisión:** No alterar `data/productos.csv` (fuente oficial de solo lectura). Eliminar el bloqueo por colisión en `seed.ts` y consolidar también este tercer grupo duplicado bajo **Last-Write-Wins** (quedando **117 productos únicos**, 8 categorías, 20 subcategorías y 2 usuarios), registrando ambas filas en `warnings.consolidatedDuplicateUpcs` y `warnings.sanitizedRows`.

## Instrucción de Implementación
1. Actualizar `backend/prisma/seed.ts`, ejecutar `npm run seed` dos veces seguidas para comprobar idempotencia y mostrar el resumen JSON final.
2. Implementar los módulos de negocio en `backend/` cumpliendo el contrato del Product Owner:
   - **`Auth`:** `GET /auth/login?username=@username&password=@password` firmando JWT `HS256` sin expiración usando el secreto dinámico recibido en `X-Jwt-Secret`, y `401` diferenciando usuario inexistente vs. contraseña incorrecta.
   - **Guardia Dual de Seguridad y Roles:** Leer `Authorization: Bearer <token>` en peticiones `GET` y la propiedad `token` del body JSON en peticiones de escritura (`POST`, `PUT`, `PATCH`, `POST /products/:id/delete`), validando contra `X-Jwt-Secret` y restringiendo mutaciones a `admin` (`403` para `manager`).
   - **`Categories` y `Products`:** Endpoints `GET /categories`, `GET /categories/:categoryCode/subcategories` y CRUD completo de productos con validación de pertenencia categoría/subcategoría y fechas UTC ISO 8601.
   - **Operación y Diagnóstico:** `POST /load` (carga idempotente vía HTTP), `GET /health` y `GlobalExceptionFilter` devolviendo el detalle técnico completo en errores `500`.
