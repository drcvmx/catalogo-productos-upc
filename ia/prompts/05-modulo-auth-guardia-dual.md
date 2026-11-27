# Prompt 05 — Módulo Auth y Guardia Dual

## Objetivo

Implementar autenticación y autorización en `backend/` sobre NestJS y Prisma existentes. No implementar aquí los módulos Products ni Categories.

## Contrato de login

- `GET /auth/login?username=<username>&password=<password>`.
- El cliente debe incluir `X-Jwt-Secret`, también en el login.
- Consultar `User` por `username`. Responder `401` con un mensaje diferente cuando el usuario no existe y cuando la contraseña no coincide.
- Las contraseñas iniciales están almacenadas en texto plano por el requerimiento del Product Owner.
- Responder `{ "accessToken": "..." }` con JWT firmado con `HS256`, usando el valor de `X-Jwt-Secret` de esa petición.
- Incluir `sub`, `username` y `role` en el payload. No establecer expiración ni incluir `exp`.

## Guardia dual y roles

- El login es público, pero el header `X-Jwt-Secret` sigue siendo obligatorio.
- En `GET`, leer el token exclusivamente de `Authorization: Bearer <token>`.
- En mutaciones (`POST /products`, `PUT`/`PATCH /products/:id` y `POST /products/:id/delete`), leer el token de `body.token`. Si luego se exponen rutas `DELETE`, también deben usar el body.
- Verificar cada token con el secreto recibido en el mismo request y limitar los algoritmos aceptados a `HS256`.
- `admin` puede leer y escribir. `manager` solo puede ejecutar `GET`; rechazar sus mutaciones con `403`.
- Rechazar headers, tokens o roles inválidos con `401`.
- Habilitar CORS para los headers `Authorization` y `X-Jwt-Secret`.

## Integración y verificación

- Registrar la guardia como `APP_GUARD` para proteger rutas por defecto y permitir acceso público mediante metadatos explícitos.
- Mantener Prisma `^6.19.0` y trabajar dentro de `backend/`.
- La aplicación debe cargar el `.env` compartido en la raíz para conectar Prisma cuando se ejecute `npm run start:dev` desde `backend/`.
- Verificar compilación, login válido, los dos motivos de `401`, JWT sin `exp`, rechazo de secreto incorrecto, lectura por ambos roles y `403` a manager en una mutación.
- Registrar en `ia/bitacora-errores.md` cada error de compilación, tipos, pruebas, dependencias o integración encontrado durante la tarea, junto con causa y corrección.
