import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401 });

    const body = await request.json();
    const tituloId = String(body?.tituloId || '');
    const haciaAccionistaId = String(body?.haciaAccionistaId || '');
    const cantidad = Number(body?.cantidad || 0);
    if (!tituloId || !haciaAccionistaId || !Number.isFinite(cantidad) || cantidad <= 0) {
      return new Response(JSON.stringify({ ok: false, error: 'Parámetros inválidos' }), { status: 400 });
    }

    // Llamar RPC endosar_titulo para que la BD haga la operación atómica
    const { data, error } = await supabase.rpc('endosar_titulo', {
      p_titulo_id: tituloId,
      p_hacia_accionista_id: haciaAccionistaId,
      p_cantidad: cantidad,
    });
    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 });

    return new Response(JSON.stringify({ ok: true, result: data }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500 });
  }
}

