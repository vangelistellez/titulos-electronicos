# Títulos Electrónicos

Aplicación web para gestionar el onboarding de sociedades y accionistas, emisión de títulos electrónicos y autenticación con Supabase.

## Stack

- Astro 5 (islas interactivas opcionales)
- Tailwind CSS para estilos
- UI components: shadcn/ui (sobre Tailwind + Radix UI)
- Supabase (auth y base de datos)
- pdf-lib para generación de PDFs

## Estructura del proyecto

```
/
├─ public/
├─ src/
│  ├─ components/
│  ├─ lib/
│  │  ├─ services/
│  │  ├─ utils/pdfGenerator.ts
│  │  └─ supabase.ts
│  └─ pages/
│     ├─ index.astro
│     ├─ login.astro
│     └─ admin/
│        ├─ dashboard.astro
│        ├─ registrar-sociedad.astro
│        └─ registrar-accionista.astro
└─ package.json
```

## Desarrollo local

- `npm install` para instalar dependencias
- `npm run dev` inicia el servidor en `http://localhost:4321`
- Variables de entorno requeridas en `.env`:
  - `PUBLIC_SUPABASE_URL`
  - `PUBLIC_SUPABASE_ANON_KEY`

### Notas de Autenticación SSR

- Integrado `@supabase/ssr` en `src/lib/supabase.ts` para que las sesiones funcionen en SSR mediante cookies de Astro.
- Middleware en `src/middleware.ts` protege rutas bajo `/admin` y redirige a `/login` si no hay sesión.

### Almacenamiento de PDFs

- La emisión genera un PDF con `pdf-lib` y lo sube a Supabase Storage en el bucket `titulos` con ruta `titulos/{id}.pdf`.
- Asegúrate de crear el bucket `titulos` (público o con reglas adecuadas) en tu proyecto de Supabase.

## UI Components (shadcn/ui)

- Se emplean componentes basados en shadcn/ui para consistencia, accesibilidad y composición con Tailwind.
- Los componentes viven bajo `src/components/ui/` y se consumen desde páginas `.astro` (como HTML estilado) o, para componentes interactivos complejos, mediante islas React cuando sea necesario.

## Notas

- La generación de PDFs se realiza con `pdf-lib` en `src/lib/utils/pdfGenerator.ts`.
- Los servicios de Supabase están en `src/lib/services/`.
