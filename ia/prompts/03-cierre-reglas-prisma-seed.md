# Prompt 03 — Cierre de Reglas de Borde e Implementación de Prisma y Seed (`HU-01`)

## Contexto y Decisiones Arquitectónicas
Tras auditar `data/productos.csv` (120 filas, 8 categorías, 20 subcategorías), se cierran las reglas de borde antes de persistir datos:

1. **UPC de 11 dígitos (`10433218194`):** Aplicar relleno a la izquierda con ceros (`padStart(12, '0')` → `010433218194`), persistirlo como `BIGINT` en PostgreSQL y serializarlo siempre como cadena de 12 dígitos en la salida JSON de la API.
2. **UPCs duplicados con distinta descripción (`731135748917` y `778100434956`):** Aplicar la regla determinista **Last-Write-Wins** (la última ocurrencia válida actualiza descripción y auditoría mediante `upsert`), conservando en memoria las filas originales en conflicto para reportarlas en el resumen.
3. **Política de consolidación:** No abortar la carga ante datos sucios; sanear comas no escapadas en `UpcDescription`, expandir notación científica (`4.24E+11` → `424000000000`), reemplazar letra `O` por `0` y consolidar por `upcCode` único, devolviendo el resumen detallado de conteos y advertencias.

## Instrucción de Implementación
1. Instalar `prisma`, `@prisma/client`, `csv-parse`, `dotenv` y `tsx` en `backend/`.
2. Crear `backend/prisma/schema.prisma` apuntando a `DATABASE_URL` con los modelos `User`, `Category`, `SubCategory` y `Product` (`upcCode` como `BigInt @unique`, relaciones `Category -> SubCategory -> Product`).
3. Ejecutar la migración inicial (`npx prisma migrate dev --name init`).
4. Implementar `backend/prisma/seed.ts` (y el script `"seed"` en `backend/package.json`) idempotente para cargar los usuarios iniciales (`admin@prueba.local` y `manager@prueba.local`) y el catálogo de `data/productos.csv`.
