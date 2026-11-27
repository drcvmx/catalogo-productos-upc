# Prompt 07: Frontend Next.js para Catálogo UPC (HU-02, HU-03, HU-04, HU-E3)

## Objetivo
Implementa una aplicación web sencilla, clara y funcional en `frontend/`
(Next.js App Router + TypeScript + Tailwind CSS) conectada al backend NestJS
ya operativo, cumpliendo estrictamente las reglas del contrato. Prioriza la
lógica y los contratos sobre la estética. Código limpio y fácil de auditar,
sin librerías de UI ni de estado extra.

## Paso 0: verificar antes de codificar (no inventes)
1. Si `frontend/` no existe, créalo desde la raíz del monorepo:
   `npx create-next-app@latest frontend --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm`
   y agrega `!.env.example` al final de `frontend/.gitignore`.
2. Lee los controllers y DTOs del backend y confirma: rutas exactas de
   categorías y subcategorías, nombres de campos del producto, forma de la
   respuesta de `GET /products` y roles posibles. Si algo difiere de este
   prompt, detente y avísame antes de implementarlo.
3. Confirma que el CORS del backend permite el origen del frontend. Corre el
   frontend en el puerto 3001 (`next dev -p 3001`), porque el 3000 es del backend.

## Reglas técnicas obligatorias

### 1. Entorno
- `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:3000`) y
  `NEXT_PUBLIC_JWT_SECRET` en `frontend/.env.local` (ignorado por Git).
- `frontend/.env.example` sin secretos reales (debe quedar versionado).

### 2. Autenticación y sesión (HU-03)
- Login con `GET /auth/login?username=...&password=...` (usa
  `encodeURIComponent`) enviando `X-Jwt-Secret: <NEXT_PUBLIC_JWT_SECRET>`.
- Si el backend devuelve `401`, muestra claramente el mensaje devuelto
  (usuario inexistente o contraseña incorrecta).
- Guarda `{ accessToken }` en `localStorage` (clave `accessToken`).
- Decodifica el payload del JWT en cliente SIN librerías (base64url +
  `JSON.parse`) para obtener `role` y `username`.
- Logout: elimina el token de `localStorage` y redirige a `/login`.
- Rutas protegidas: sin token, redirigir a `/login`.

### 3. Cliente API con regla dual de token (HU-02 y HU-03)
- Todo `fetch` vive en `lib/api.ts` (una función `request` centralizada).
- Siempre `X-Jwt-Secret` en cada petición, incluido el login.
- `GET`: token en `Authorization: Bearer <token>`.
- `POST`, `PUT`, `DELETE`: `token` dentro del body JSON junto con el payload
  (`{ ...datos, token }`). En `DELETE` el body es `{ token }` con
  `Content-Type: application/json`.
- Si `!res.ok`, lanza `ApiError { status, message, detail }` y la UI muestra
  status, message y body completo de la respuesta (HU-02 criterio 10),
  incluido el `403` del rol manager.

### 4. Catálogo, selección dependiente y CRUD (HU-02, HU-04, HU-E3)
- Listado: `upcDescription`, `upcCode` (12 dígitos), `categoryCode`,
  `subCategoryCode`, `dateAdded` y `updatedDate`, con acceso al detalle
  (`GET /products/:id`) siempre visible.
- Selectores dependientes (HU-E3): al elegir categoría (`GET /categories` y sus
  subcategorías), carga solo las subcategorías correspondientes y limpia
  `subCategoryCode`. El selector de subcategoría queda deshabilitado hasta
  elegir categoría.
- Validación en formulario: `upcCode` con `/^\d{12}$/`, `categoryCode` y
  `subCategoryCode` obligatorios. Antes de `POST /products`, verifica en el
  listado cargado en memoria si el `upcCode` ya existe y avisa sin enviar la
  petición. En edición, ignora el propio producto en esa comparación.
- Auditoría (HU-02 criterio 7), UTC ISO 8601 sin milisegundos
  (`new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')`), con helper en
  `lib/dates.ts`:
  - Alta: envía `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`
    (`addedBy` y `modifiedBy` = username del JWT).
  - Edición: conserva `dateAdded` y `addedBy`; actualiza `updatedDate` y `modifiedBy`.
- Eliminación con confirmación explícita.
- Control por rol (HU-04): si `role === 'manager'`, no renderizar los botones
  de crear, editar ni eliminar (además de respetar el `403` del backend).

## Sistema visual: mínimo y sobrio
Solo clases Tailwind por defecto. Sin tokens personalizados, fuentes externas,
logo, imágenes ni librerías de UI.
1. **Limpieza:** en `app/globals.css` elimina las variables y el
   `@media (prefers-color-scheme: dark)` de la plantilla. Fondo `bg-slate-50`,
   texto `text-slate-900`, `font-sans`. Solo modo claro.
2. **Acento único:** `blue-600` (hover `blue-700`) para botón primario, links y
   `focus:ring-blue-500`. Ningún otro color de marca.
3. **Neutros:** bordes `slate-300`, texto secundario `slate-500`, superficies
   `bg-white border border-slate-200 rounded-md`. Sin sombras, degradados ni animaciones.
4. **Semánticos:** error `red-600` sobre `red-50` con borde `red-200`; éxito
   `green-600` sobre `green-50`; UPC duplicado `amber-700` sobre `amber-50`.
5. **Componentes:**
   - Botón primario: `bg-blue-600 text-white rounded-md px-4 py-2 text-sm disabled:opacity-50`.
   - Secundario: `border border-slate-300 bg-white`. Peligro: `bg-red-600 text-white`.
   - Inputs/selects: `w-full border border-slate-300 rounded-md px-3 py-2 text-sm`.
     Select deshabilitado: `bg-slate-100 cursor-not-allowed`.
   - Tabla: cabecera `bg-slate-100 text-xs uppercase text-slate-600`, filas con
     `border-t border-slate-200`, contenedor `overflow-x-auto`. `upcCode` en `font-mono`.
   - Modal/confirmación: overlay `bg-black/40`, panel blanco `max-w-md p-6 rounded-md`.
   - `ErrorBox`: estilo de error semántico y el detalle técnico completo
     (status, message, body) en `<pre className="text-xs overflow-auto">`.
6. **Layout:** contenedor `max-w-5xl mx-auto px-4`. Header blanco con borde
   inferior: título fijo "Catálogo UPC" a la izquierda; a la derecha username,
   rol en texto plano y botón "Cerrar sesión". Login: tarjeta centrada `max-w-sm`.
7. **Estados obligatorios:** "Cargando...", lista vacía ("No hay productos"),
   error con `ErrorBox` y botones de envío deshabilitados mientras hay una
   petición en curso.
8. **Accesibilidad mínima:** `<label htmlFor>` en cada campo, `type="password"`
   en la contraseña, foco visible.

## Estructura esperada
frontend/
  app/login/page.tsx, app/products/page.tsx, app/layout.tsx
  components/ProductForm.tsx, ProductDetail.tsx, ConfirmDialog.tsx, ErrorBox.tsx
  lib/api.ts, lib/auth.ts, lib/dates.ts, lib/types.ts

## Bitácora y verificación
- Anota en `ia/bitacora-errores.md` cualquier error de compilación, CORS, tipos,
  rutas o integración que surja al levantar y probar el frontend, con su causa
  raíz y solución. Anota también, como desviación aceptada por contrato, que
  `NEXT_PUBLIC_JWT_SECRET` expone el secreto en el bundle del navegador.
- `npm --prefix frontend run build` debe pasar sin errores antes de cerrar.

## Entrega
1. Código por archivo y comandos de arranque.
2. Checklist de pruebas manuales: login con `401`, rol manager sin botones de
   escritura, UPC duplicado, selector dependiente, auditoría en alta y edición,
   delete con confirmación y error de API con detalle técnico.