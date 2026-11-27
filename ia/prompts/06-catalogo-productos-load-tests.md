# Prompt 06 — Catálogo, CRUD de Productos (`HU-02`), Extras (`HU-E1` a `HU-E3`) y Pruebas

## Alcance Exacto según el PDF (`HU-01` a `HU-04` y Extras `HU-E1` a `HU-E3`)
Con `Auth` y la guardia dual ya operativos, implementa los módulos restantes del backend en `backend/src/`:

1. **Catálogo solo lectura (`CategoriesModule` — `HU-02` y `HU-E3`):**
   - `GET /categories`: devuelve las categorías ordenadas (`categoryCode`), soportando valores vacíos (`""`) y minúsculas (`lac`).
   - `GET /categories/:categoryCode/subcategories` (y soporte mediante query `?categoryCode=` para cubrir la categoría vacía sin romper rutas HTTP): devuelve únicamente las subcategorías pertenecientes a esa categoría.

2. **Productos (`ProductsModule` — `HU-02` y `HU-04`):**
   - `GET /products`: devuelve el listado de productos con `id`, `upcDescription`, `upcCode` (serializado siempre a 12 dígitos), `categoryCode`, `subCategoryCode`, `dateAdded`, `updatedDate`, `addedBy` y `modifiedBy` (todos los roles autenticados pueden consultar).
   - `GET /products/:id`: devuelve el detalle completo del producto (`404` con mensaje claro si el `id` no existe).
   - `POST /products` (solo `admin`, con `token` en el body JSON):
     - Valida campos obligatorios (`upcCode`, `categoryCode`, `subCategoryCode`) devolviendo `400` con el campo faltante.
     - Valida que `upcCode` tenga 12 dígitos numéricos y no exista previamente (`409` o `400` indicando que el código UPC ya existe).
     - Valida que la combinación `(categoryCode, subCategoryCode)` exista en `SubCategory` (`400` si la subcategoría no pertenece a la categoría).
     - Persiste `dateAdded`, `updatedDate` (UTC ISO 8601), `addedBy` y `modifiedBy` respetando los valores enviados por el cliente cuando estén presentes (o usando el usuario del token y la hora UTC actual como respaldo).
   - `PUT /products/:id` (y `PATCH /products/:id` como alias, solo `admin`, con `token` en body JSON):
     - Devuelve `404` si no existe, valida pertenencia `(categoryCode, subCategoryCode)` y formato de `upcCode`, y persiste `updatedDate` (UTC ISO 8601) y `modifiedBy` recibidos del formulario (o del token/reloj UTC como respaldo).
   - `DELETE /products/:id` (y `POST /products/:id/delete` como alias, solo `admin`, leyendo `token` desde el body JSON):
     - Devuelve `404` si el producto no existe y elimina el registro si existe.

3. **Carga Inicial HTTP, Salud y Manejo Global de Errores (`HU-01`, `HU-02` Criterio 10, `HU-E2`):**
   - `POST /load`: endpoint público (`@Public()`, sin token, tal como indica la nota técnica de `HU-01`) que ejecuta de forma idempotente la carga de `data/productos.csv` y devuelve el resumen de conteos y saneamientos.
   - `GET /health`: endpoint público (`@Public()`) que verifica la API y la conexión a PostgreSQL (`HU-E2`).
   - `GlobalExceptionFilter`: captura errores inesperados (`500`) y excepciones HTTP devolviendo una respuesta JSON estructurada con código, mensaje y el detalle técnico completo del error (`detail` / causa) para diagnóstico rápido (`HU-02` Criterio 10).

4. **Pruebas Unitarias (`HU-E1` — Jest):**
   - Resuelve el problema de resolución ESM de `@nestjs/testing` en `backend/jest.config.ts` y documenta la causa y solución en `ia/bitacora-errores.md`.
   - Implementa pruebas unitarias en Jest cubriendo: campos obligatorios, validación de UPC único, pertenencia categoría/subcategoría, login (`200` y `401` diferenciado) y permisos por rol (`admin` vs. `manager` con `403`).
   - Ejecuta `npm test` y `npm run build` dentro de `backend/` hasta que ambos pasen en verde, registrando cualquier incidencia encontrada en `ia/bitacora-errores.md`.
