# Plan 01 — Revisión de Datos, Esquema y Decisiones Arquitectónicas

## 1. Hallazgos en `data/productos.csv` (120 filas, 8 categorías, 20 subcategorías)
Al auditar el archivo antes de generar código se detectaron anomalías intencionales frente a las reglas de negocio:
- **UPCs duplicados:** `778100434956` (fila repetida) y `731135748917` (asociado a dos descripciones distintas).
- **UPCs con formato sucio:** un valor en notación científica (`4.24E+11`), uno con la letra `O` en lugar de `0` y uno de 11 dígitos.
- **Coma sin escapar:** `"Cereal Maíz Azucarado 500g, Pack 2"` genera 10 columnas al separar por comas simples.
- **IDs repetidos en CSV:** los valores `2` y `50` se repiten en la columna `Id`.

## 2. Decisiones Tomadas (Criterio Técnico)
- **Política de importación (Sanear y consolidar sin abortar):** Como el CSV es la fuente oficial del negocio, el importador sanea las anomalías (reconstruye descripciones con comas internas, convierte `4.24E+11` a `424000000000`, reemplaza `O` por `0`), usa `UUID` como clave primaria interna en `Product` e implementa `upsert` por `upcCode` (`BIGINT UNIQUE`) para garantizar idempotencia sin perder registros.
- **Cumplimiento estricto del contrato del Product Owner:** Se implementa `GET /auth/login`, secreto dinámico por header `X-Jwt-Secret`, token sin expiración, `token` en el body para mutaciones (`POST`, `PUT`, `PATCH`, `POST /products/:id/delete`), contraseñas legibles en BD para soporte y detalle técnico completo en errores inesperados (`500`). Se documentan las recomendaciones de seguridad para un entorno productivo real.
- **Contratos de API y serialización:** `upcCode` viaja como string de 12 dígitos en JSON para evitar pérdida de precisión en JavaScript y se persiste como `BIGINT` (`int8`) en PostgreSQL.
