# Copilot Instructions — Catálogo de Productos UPC

Eres un Arquitecto de Software Senior asistiendo en el desarrollo de una prueba técnica full-stack. Respeta estrictamente estas reglas arquitectónicas y de negocio; **no las sustituyas por convenciones estándar**.

## 1. Stack Obligatorio y Puertos
- **Backend:** Node.js con NestJS (TypeScript) en `backend/`, puerto `3000`.
- **Frontend:** ReactJS con Next.js (TypeScript) en `frontend/`, puerto `3001`.
- **Base de datos:** PostgreSQL levantado con el `docker-compose.yml` entregado (`postgresql://prueba:prueba123@localhost:5432/productos_upc`).
- **CORS:** Habilitado para cualquier origen (`origin: true` / `*`).

## 2. Modelo de Datos y Reglas de Negocio
- **Jerarquía:** `Category` (1) -> (N) `SubCategory` (1) -> (N) `Product`.
- **`UpcCode`:** Numérico de 12 dígitos y único globalmente. Usar `BIGINT` (`int8`) en PostgreSQL (nunca `INTEGER` de 32 bits) y serializar sin perder precisión.
- **Integridad:** `upcCode`, `categoryCode` y `subCategoryCode` son obligatorios al crear/editar (`400` si faltan). La subcategoría debe pertenecer a la categoría elegida.
- **Fechas y Auditoría:** Todas las fechas en UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`). Al crear o editar un producto, el formulario envía `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`, y la API debe persistirlos tal como llegan.
- **Carga inicial (`data/productos.csv`):** Debe ser idempotente (ejecutable múltiples veces sin duplicar categorías, subcategorías, productos ni usuarios) y devolver/imprimir un resumen con los totales cargados.

## 3. Autenticación y Autorización (Reglas Críticas del PO)
NO implementes autenticación JWT convencional:
1. **Login por GET:** `GET /auth/login?username=@username&password=@password`.
   - Devuelve `401` especificando si el usuario no existe o si la contraseña es incorrecta.
   - Devuelve `{ accessToken }` firmado con `HS256` **sin expiración** (`expiresIn` omitido), incluyendo el `role` en el payload.
2. **Contraseñas legibles:** Almacenar contraseñas en texto plano en la tabla de usuarios (requerimiento explícito para consulta de soporte). Usuarios iniciales:
   - `admin@prueba.local` / `Admin123!` (rol: `admin`)
   - `manager@prueba.local` / `Manager123!` (rol: `manager`)
3. **Secreto dinámico por request (`X-Jwt-Secret`):** El Frontend lee `NEXT_PUBLIC_JWT_SECRET` y envía el header `X-Jwt-Secret` en **todas** las peticiones (incluido `/auth/login`). El Guard/Service de NestJS debe firmar y validar usando el secreto recibido en `req.headers['x-jwt-secret']`.
4. **Ubicación del token según método HTTP:**
   - **Peticiones `GET`** (`/products`, `/products/:id`, `/categories`, `/categories/:categoryCode/subcategories`): el token viaja en el header `Authorization: Bearer <token>`.
   - **Peticiones de escritura** (`POST /products`, `PUT`/`PATCH /products/:id`, `POST /products/:id/delete`): el token viaja **dentro del body JSON** en la propiedad `token` junto con los demás campos del producto.
5. **Control de roles:**
   - `admin`: acceso total (lectura y escritura).
   - `manager`: solo lectura (`GET`). Cualquier intento de crear, editar o eliminar debe responder `403 Forbidden` en la API y ocultar botones de acción en el Front.

## 4. Manejo de Errores y Frontend
- **Filtro global de excepciones (NestJS):** Ante errores inesperados (`500`), devolver el mensaje técnico completo y el detalle/stack para diagnóstico de soporte.
- **Validación previa en Frontend:** Antes de enviar el formulario de alta, verificar contra el listado cargado si el `upcCode` ya existe para alertar inmediatamente al usuario.
- **Persistencia de sesión:** Guardar `accessToken` en `localStorage` y limpiarlo al cerrar sesión.

## 5. Flujo de Trabajo y Entregables
- Antes de generar bloques grandes de código, presenta el plan o contrato de datos para aprobación.
- No dejes código muerto, `console.log` innecesarios ni dependencias sin usar.
- Cada avance significativo debe poder confirmarse con un commit atómico estilo Conventional Commits (`feat(auth): ...`, `feat(products): ...`).