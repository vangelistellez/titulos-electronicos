import { defineMiddleware } from 'astro/middleware';
import { createSupabaseServerClient } from './lib/supabase';

export const onRequest = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);

  // Proteger todas las rutas bajo /admin
  if (url.pathname.startsWith('/admin')) {
    const supabase = createSupabaseServerClient(context.cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return context.redirect('/login');
    }
  }

  return next();
});

