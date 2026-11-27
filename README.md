# Catálogo de Productos UPC

La prueba técnica completa, historias de usuario y criterios de evaluación están en `PruebaTecnica_Productos_UPC.pdf`.

## Requisitos

- Docker Engine con el plugin Docker Compose.
- Node.js 22 o superior y npm 10 o superior para ejecutar el backend fuera de Docker.

### Windows y Docker Desktop

En PowerShell, copia los archivos de entorno solo si todavía no existen:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path frontend/.env.local)) { Copy-Item frontend/.env.example frontend/.env.local }
```

Para probar la API desde PowerShell, usa `curl.exe` (en lugar del alias `curl`):

```powershell
curl.exe http://localhost:3000/health
```

Si Docker Desktop informa que **Virtual Machine Platform is not enabled**, abre PowerShell como Administrador, ejecuta el comando siguiente y reinicia Windows:

```powershell
Enable-WindowsOptionalFeature -Online -FeatureName VirtualMachinePlatform -NoRestart
```

Si informa que **WSL is not installed**, abre PowerShell como Administrador, ejecuta `wsl --install` y reinicia el equipo antes de volver a ejecutar `docker compose`.

## Ejecutar todo con Docker

Desde la raíz del repositorio:

```bash
docker compose up -d --build
docker compose ps
```

En PowerShell, crea `.env` primero con el comando de copia de la sección Windows.
En Bash (Linux/macOS), usa `cp -n .env.example .env`.

Compose inicia PostgreSQL en `localhost:5432` y el backend en `http://localhost:3000`. El backend espera a que PostgreSQL esté saludable, aplica las migraciones Prisma pendientes al arrancar y expone `/health`; Compose marca el servicio como saludable cuando esa ruta confirma la conexión a la base.

Comprobar el backend y PostgreSQL:

```bash
curl http://localhost:3000/health
docker compose exec db pg_isready -U prueba -d productos_upc
```

En PowerShell, usa `curl.exe http://localhost:3000/health`.

Respuesta esperada de la API:

```json
{"status":"ok","database":"connected"}
```

El CSV se monta en el contenedor del backend como `/data/productos.csv` en solo lectura.

## Ejecutar el backend localmente

Este modo es útil para desarrollo con `start:dev`. Levanta solo PostgreSQL en Docker:

```bash
cp -n .env.example .env
docker compose up -d db
npm ci --prefix backend
npm --prefix backend run prisma:generate
npm exec --prefix backend -- prisma migrate deploy
npm --prefix backend run start:dev
```

La API queda en `http://localhost:3000`. El `.env` de la raíz contiene `DATABASE_URL` para conectar el proceso local a `localhost:5432`.

## Carga inicial

La carga es idempotente y devuelve un resumen con conteos, saneamientos y UPC consolidados. Ejecuta una de estas opciones desde la raíz:

```bash
npm --prefix backend run seed
```

O bien, con la API disponible:

```bash
curl -X POST http://localhost:3000/load
```

En PowerShell, usa `curl.exe -X POST http://localhost:3000/load`.

## Pruebas

```bash
npm --prefix backend test -- --runInBand
npm --prefix backend run build
```

## Ejecutar el frontend

Configura las variables locales (el secreto debe coincidir con `NEXT_PUBLIC_JWT_SECRET` del entorno compartido):

En PowerShell, crea `frontend/.env.local` con el comando de copia de la sección Windows.
En Bash (Linux/macOS), usa `cp -n frontend/.env.example frontend/.env.local`.

Edita `frontend/.env.local` y reemplaza el valor de `NEXT_PUBLIC_JWT_SECRET` por el secreto compartido. Luego inicia Next.js en el puerto `3001`:

```bash
npm ci --prefix frontend
npm --prefix frontend run dev
```

Abre http://localhost:3001. El login almacena el token en `localStorage`; el frontend envía el secreto en `X-Jwt-Secret` desde el navegador, conforme al contrato de la prueba.

### Checklist manual del frontend

- Probar login con usuario inexistente y contraseña incorrecta; ambos deben mostrar el mensaje `401` devuelto por la API.
- Iniciar como `manager`; comprobar que se muestra el listado y el detalle, pero no los botones Crear, Editar ni Eliminar.
- Iniciar como `admin`; intentar un UPC existente y verificar que se avisa sin enviar una petición. La API también debe rechazar duplicados.
- Cambiar la categoría y comprobar que la subcategoría se limpia, se deshabilita sin categoría y solo muestra opciones de esa categoría.
- Crear un producto y comprobar `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`; editarlo y verificar que se conservan los dos campos de alta y cambian los de modificación.
- Eliminar un producto y comprobar que Cancelar no lo borra y que la confirmación sí ejecuta el borrado.
- Provocar un error API (por ejemplo, un `403` con una sesión manager en una mutación desde DevTools) y verificar status, mensaje y cuerpo técnico completo.

## Variables de entorno

Crear `.env` a partir de `.env.example`. La configuración de PostgreSQL predeterminada es `postgresql://prueba:prueba123@localhost:5432/productos_upc`. Dentro de Docker Compose, el backend usa el hostname interno `db` en vez de `localhost`.

## Credenciales de prueba

- **Administrador (`admin`, lectura y CRUD):** `admin@prueba.local` / `Admin123!`
- **Manager (`manager`, solo lectura; oculta las acciones de escritura y recibe `403` en mutaciones):** `manager@prueba.local` / `Manager123!`

Los puertos predeterminados son PostgreSQL `5432`, backend `3000` y frontend `3001`. Los valores coinciden con `.env.example`, `docker-compose.yml` y el script `npm run dev` de `frontend/package.json`.

## Adminer opcional

```bash
docker compose --profile tools up -d adminer
```

Abre http://localhost:8080 y conéctate usando PostgreSQL, servidor `db`, usuario `prueba`, contraseña `prueba123` y base `productos_upc`.

## Detener servicios

```bash
docker compose down
```

Para borrar también los datos persistidos de PostgreSQL:

```bash
docker compose down -v
```

## Auditoría de decisiones sobre IA

Las decisiones verificables sobre propuestas de la IA, cambios aplicados y alternativas descartadas se documentan en [`ia/decisiones-ia.md`](ia/decisiones-ia.md), junto con sus referencias a la bitácora técnica y al historial Git.
