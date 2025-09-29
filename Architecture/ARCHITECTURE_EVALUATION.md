# Architecture Evaluation

## Overview

- Frontend: Astro 5 con Tailwind CSS.
- Autenticación y datos: Supabase (`@supabase/supabase-js`).
- Generación de documentos: `pdf-lib` en `src/lib/utils/pdfGenerator.ts`.
- Servicios de dominio: contratos e implementaciones en `src/lib/services/`.

## UI Layer

- Library: shadcn/ui (patrones de componentes sobre Tailwind y Radix UI).
- Objetivos: accesibilidad por defecto, diseño consistente y componentes componibles.
- Organización: componentes reutilizables en `src/components/ui/`.
- Estilos: utilidades de Tailwind y tokens de diseño expandidos en `tailwind.config.mjs` cuando se requiera.

### Integración en Astro

- Componentes únicamente presentacionales pueden exportarse como fragmentos `.astro` con clases de Tailwind.
- Para componentes interactivos más avanzados (p. ej., Dialog, Dropdown), usar islas React y encapsular el componente en `src/components/ui/*` (requiere añadir la integración de React en Astro cuando sea necesario).

## Servicios y Flujo de Datos

- `src/lib/services/*`: contratos TypeScript (interfaces) y servicios con Supabase (por ejemplo `SupabaseOnboardingService`, `SupabaseAccionistaOnboardingService`, `SupabaseEmissionService`).
- `src/lib/supabase.ts`: factoría de cliente de Supabase para uso en server y browser.
- Páginas en `src/pages/**` orquestan formularios y llamadas a servicios.

## Decisiones y Trade‑offs

- Elegir patrones shadcn/ui reduce el costo de diseño y mejora accesibilidad sin imponer un runtime adicional.
- Copiar/ajustar componentes ofrece flexibilidad, con el costo de mantenimiento manual de estilos.
- Para interactividad compleja, el uso de islas React agrega una dependencia puntual pero mantiene el rendimiento de Astro.

## Estado

- La base de estilos es Tailwind. Los componentes shadcn/ui se agregan de manera incremental según necesidad bajo `src/components/ui/`.

