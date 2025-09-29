import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    const body = await request.json();
    const origenAccionistaId = String(body?.origenAccionistaId || '');
    const destinoAccionistaId = String(body?.destinoAccionistaId || '');
    const serieId = String(body?.serieId || '');
    const cantidad = Number(body?.cantidad || 0);

    if (!origenAccionistaId || !destinoAccionistaId || !serieId || !Number.isFinite(cantidad) || cantidad <= 0) {
      return new Response(JSON.stringify({ ok: false, error: 'Parámetros inválidos' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }
    if (origenAccionistaId === destinoAccionistaId) {
      return new Response(JSON.stringify({ ok: false, error: 'No puedes endosar a la misma persona' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    // Obtener sociedad del origen y validar que el ejecutor sea Admin en esa sociedad
    const { data: acc, error: accErr } = await supabase
      .from('accionistas')
      .select('sociedad_id')
      .eq('id', origenAccionistaId)
      .maybeSingle();
    if (accErr) return new Response(JSON.stringify({ ok: false, error: accErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!acc) return new Response(JSON.stringify({ ok: false, error: 'Accionista origen no encontrado' }), { status: 404, headers: { 'content-type': 'application/json' } });
    const { data: adminCheck, error: adminErr } = await supabase
      .from('perfiles')
      .select('id')
      .eq('id', session.user.id)
      .eq('sociedad_id', acc.sociedad_id)
      .eq('rol', 'Administrador')
      .maybeSingle();
    if (adminErr) return new Response(JSON.stringify({ ok: false, error: adminErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!adminCheck) return new Response(JSON.stringify({ ok: false, error: 'Requiere rol Administrador en esta sociedad' }), { status: 403, headers: { 'content-type': 'application/json' } });

    const { data, error } = await supabase.rpc('endosar_por_saldo', {
      p_origen_accionista_id: origenAccionistaId,
      p_destino_accionista_id: destinoAccionistaId,
      p_serie_id: serieId,
      p_cantidad: cantidad,
    });

    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ ok: true, result: data }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
