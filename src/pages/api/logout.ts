import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function POST({ cookies }: APIContext) {
  const supabase = createSupabaseServerClient(cookies);
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  // Redirigir siempre a /login; si hay error, se ignora para no filtrar estado de sesión
  return new Response(null, {
    status: 303,
    headers: { Location: '/login' },
  });
}

export async function GET(ctx: APIContext) {
  // Permitir GET por conveniencia, pero preferir POST
  return POST(ctx);
}

