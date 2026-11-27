## Herramientas y agentes de IA utilizados

En este proyecto operé bajo un flujo de desarrollo asistido por especificaciones, manteniendo el control de la arquitectura, la validación de datos y las reglas del contrato:

- **Gemini:** Planeación inicial de arquitectura, análisis de historias de usuario (`HU-01` a `HU-E3`), diseño de prompts estructurados (`ia/prompts/`), revisión de riesgos y auditoría crítica contra el contrato de la prueba.
- **Claude:** Generación y refinamiento del código base en el backend (NestJS, Prisma, seed idempotente, pruebas unitarias) y estructuración del frontend en Next.js siguiendo el sistema visual minimalista.
- **GitHub Copilot:** Asistencia directa en el IDE para autocompletado contextual, verificación de tipos en TypeScript, resolución de incidencias locales (ESLint, ESM en Jest, prerender) y validación de comandos de ejecución.