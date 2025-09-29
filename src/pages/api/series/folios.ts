import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../../lib/supabase';

export async function GET({ cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    const { data: perfil, error: pErr } = await supabase
      .from('perfiles')
      .select('sociedad_id')
      .eq('id', session.user.id)
      .maybeSingle();
    if (pErr) return new Response(JSON.stringify({ ok: false, error: pErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!perfil?.sociedad_id) return new Response(JSON.stringify({ ok: false, error: 'Sociedad no encontrada' }), { status: 404, headers: { 'content-type': 'application/json' } });

    const { data, error } = await supabase
      .from('series_accionarias')
      .select('id, nombre_serie, series_folios ( ultimo_folio )')
      .eq('sociedad_id', perfil.sociedad_id)
      .order('nombre_serie', { ascending: true });
    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });

    const list = (data ?? []).map((row: any) => ({
      serie_id: row.id,
      nombre_serie: row.nombre_serie,
      ultimo_folio: Array.isArray(row.series_folios) && row.series_folios[0] ? row.series_folios[0].ultimo_folio : 0,
    }));
    return new Response(JSON.stringify({ ok: true, folios: list }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
