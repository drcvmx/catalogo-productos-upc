# Catálogo de Productos UPC

La prueba técnica completa, historias de usuario y criterios de evaluación están en `PruebaTecnica_Productos_UPC.pdf`.

## Requisitos

- Docker Engine con el plugin Docker Compose.
- Node.js 22 o superior y npm 10 o superior para ejecutar el backend fuera de Docker.

## Ejecutar todo con Docker

Desde la raíz del repositorio:

```bash
cp -n .env.example .env
docker compose up -d --build
docker compose ps
```

Compose inicia PostgreSQL en `localhost:5432` y el backend en `http://localhost:3000`. El backend espera a que PostgreSQL esté saludable, aplica las migraciones Prisma pendientes al arrancar y expone `/health`; Compose marca el servicio como saludable cuando esa ruta confirma la conexión a la base.

Comprobar el backend y PostgreSQL:

```bash
curl http://localhost:3000/health
docker compose exec db pg_isready -U prueba -d productos_upc
```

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

## Pruebas

```bash
npm --prefix backend test -- --runInBand
npm --prefix backend run build
```

## Variables de entorno

Crear `.env` a partir de `.env.example`. La configuración de PostgreSQL predeterminada es `postgresql://prueba:prueba123@localhost:5432/productos_upc`. Dentro de Docker Compose, el backend usa el hostname interno `db` en vez de `localhost`.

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
