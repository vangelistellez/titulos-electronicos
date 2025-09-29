import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../../../lib/supabase';

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    const body = await request.json();
    const serieId = String(body?.serieId || '');
    const toVal = body?.to == null ? 0 : Number(body?.to);
    if (!serieId || !Number.isFinite(toVal) || toVal < 0) {
      return new Response(JSON.stringify({ ok: false, error: 'Parámetros inválidos' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    // Validar serie y sociedad
    const { data: serie, error: sErr } = await supabase
      .from('series_accionarias')
      .select('id, sociedad_id')
      .eq('id', serieId)
      .maybeSingle();
    if (sErr) return new Response(JSON.stringify({ ok: false, error: sErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!serie) return new Response(JSON.stringify({ ok: false, error: 'Serie no encontrada' }), { status: 404, headers: { 'content-type': 'application/json' } });

    // Validar admin
    const { data: adminCheck, error: adminErr } = await supabase
      .from('perfiles')
      .select('id')
      .eq('id', session.user.id)
      .eq('sociedad_id', serie.sociedad_id)
      .eq('rol', 'Administrador')
      .maybeSingle();
    if (adminErr) return new Response(JSON.stringify({ ok: false, error: adminErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!adminCheck) return new Response(JSON.stringify({ ok: false, error: 'Requiere rol Administrador en esta sociedad' }), { status: 403, headers: { 'content-type': 'application/json' } });

    // Upsert en series_folios
    // Intentar update, si no existe, insertar
    const { error: upErr } = await supabase
      .from('series_folios')
      .upsert({ sociedad_id: serie.sociedad_id, serie_id: serieId, ultimo_folio: toVal }, { onConflict: 'sociedad_id,serie_id' });
    if (upErr) return new Response(JSON.stringify({ ok: false, error: upErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });

    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
