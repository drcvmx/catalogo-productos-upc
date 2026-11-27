# Prompt 01 — Contexto del Proyecto y Reglas No Negociables

Actúa como Arquitecto de Software Senior. Vamos a construir una aplicación full-stack de Catálogo de Productos UPC bajo estas reglas estrictas y no negociables:

1. **Stack y Estructura:**
   - Backend: NestJS (TypeScript) en puerto `3000`.
   - Frontend: Next.js (React, TypeScript) en puerto `3001`.
   - Base de datos: PostgreSQL usando exclusivamente el `docker-compose.yml` y `.env` existentes en la raíz (`postgresql://prueba:prueba123@localhost:5432/productos_upc`).
   - ORM: Prisma con migraciones reproducibles.

2. **Modelo de Datos y Reglas de Negocio:**
   - Jerarquía relacional: `Category` (1) -> (N) `SubCategory` (1) -> (N) `Product`.
   - `UpcCode` es numérico de 12 dígitos y único en todo el catálogo (`BIGINT` en PostgreSQL).
   - Fechas (`dateAdded`, `updatedDate`) siempre en UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`). Al crear o editar, la API guarda los campos `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy` que envía el cliente.
   - Carga inicial idempotente desde `data/productos.csv` (puede ejecutarse múltiples veces sin duplicar categorías, subcategorías, productos ni usuarios) y devuelve un resumen de conteos.

3. **Autenticación y Autorización (Reglas especiales del Product Owner — NO usar estándares por defecto):**
   - Login: `GET /auth/login?username=@username&password=@password`. Devuelve `401` diferenciando si el usuario no existe o si la contraseña es incorrecta. Devuelve `{ accessToken }` firmado con `HS256` sin expiración (`expiresIn` omitido), incluyendo el `role` en el payload.
   - Contraseñas: Se almacenan legibles en BD (requerimiento explícito para consulta de soporte). Usuarios iniciales: `admin@prueba.local` / `Admin123!` (rol `admin`) y `manager@prueba.local` / `Manager123!` (rol `manager`).
   - Secreto dinámico: El Frontend envía el header `X-Jwt-Secret` en todas las peticiones (incluido el login). La API debe firmar y validar el JWT usando el secreto recibido en `X-Jwt-Secret` de cada request.
   - Ubicación del token por método HTTP:
     - En peticiones `GET`: el token va en el header `Authorization: Bearer <token>`.
     - En peticiones de escritura (`POST /products`, `PUT` / `PATCH /products/:id`, `POST /products/:id/delete`): el token viaja dentro del body JSON en la propiedad `token` junto con los demás campos.
   - Roles: `admin` tiene CRUD completo; `manager` solo puede ejecutar `GET` (si intenta crear, editar o eliminar devuelve `403`).
   - CORS habilitado para cualquier origen y manejo global de excepciones que incluya el mensaje técnico completo y detalle del error.

**Tarea inicial:**
Antes de generar código, revisa los archivos existentes en el workspace (`docker-compose.yml`, `.env.example`, `data/productos.csv`) y propón la estructura de carpetas del monorepo (`backend/`, `frontend/`, `ia/`), el esquema de base de datos y los contratos de endpoints.
