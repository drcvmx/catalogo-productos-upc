# Prompt 08 — Documento de Auditoría de Decisiones sobre Código Generado por IA

## Objetivo
Crea un documento claro, sobrio y profesional (por ejemplo `ia/decisiones-ia.md` y/o la sección correspondiente en `ia/bitacora-errores.md`, enlazado desde `README.md`) que responda con evidencia verificable a: **qué aceptaste, qué modificaste y qué descartaste de lo que generó la IA, y por qué**.

## Reglas de Redacción y Evidencia
1. Usa estrictamente los criterios **Aceptado**, **Modificado** o **Descartado** en las tablas/listas (evita estados ambiguos en la columna de decisión).
2. Respalda cada decisión únicamente con evidencia real del repositorio (`ia/bitacora-errores.md` sección `#N`, archivos en `ia/prompts/`, configuración/código o commits en `git log`). No inventes hechos ni agregues decisiones sin respaldo.
3. Completa la sección de **Prompts 01 a 05** con lo que realmente se aceptó, ajustó o descartó según los prompts y commits existentes, manteniendo el tono técnico y directo.
4. Completa **Aprendizaje general** en 3 a 4 líneas enfocadas en verificación contra datos reales, respeto al contrato y criterio humano sobre la salida de la IA.

## Verificación
- Revisa que todas las referencias (`Bitácora #N`, `ia/prompts/...`, rutas o commits) existan en el repositorio.
- Ejecuta `git diff --check` y deja el documento listo para commit.
