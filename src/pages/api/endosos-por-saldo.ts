import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401 });

    const body = await request.json();
    const origenAccionistaId = String(body?.origenAccionistaId || '');
    const destinoAccionistaId = String(body?.destinoAccionistaId || '');
    const serieId = String(body?.serieId || '');
    const cantidad = Number(body?.cantidad || 0);

    if (!origenAccionistaId || !destinoAccionistaId || !serieId || !Number.isFinite(cantidad) || cantidad <= 0) {
      return new Response(JSON.stringify({ ok: false, error: 'Parámetros inválidos' }), { status: 400 });
    }

    const { data, error } = await supabase.rpc('endosar_por_saldo', {
      p_origen_accionista_id: origenAccionistaId,
      p_destino_accionista_id: destinoAccionistaId,
      p_serie_id: serieId,
      p_cantidad: cantidad,
    });

    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500 });
    return new Response(JSON.stringify({ ok: true, result: data }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500 });
  }
}

