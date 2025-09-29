import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { AstroCookies } from "astro";

export const createSupabaseServerClient = (cookies: AstroCookies) => {
  const supabase = createServerClient(
    import.meta.env.PUBLIC_SUPABASE_URL,
    import.meta.env.PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        get(name: string) {
          return cookies.get(name)?.value ?? "";
        },
        set(name: string, value: string, options?: CookieOptions) {
          // Astro acepta opciones similares; casteamos por compatibilidad tipada.
          cookies.set(name, value, options as any);
        },
        remove(name: string, options?: CookieOptions) {
          cookies.delete(name, options as any);
        },
      },
    }
  );
  return supabase;
};
