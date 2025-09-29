import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function GET({ cookies }: APIContext) {
  const supabase = createSupabaseServerClient(cookies);
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

  const { data: perfil, error: perfilError } = await supabase
    .from('perfiles')
    .select('sociedad_id')
    .eq('id', session.user.id)
    .single();
  if (perfilError || !perfil?.sociedad_id) {
    return new Response(JSON.stringify({ ok: false, error: 'Sociedad no encontrada para el usuario' }), { status: 403, headers: { 'content-type': 'application/json' } });
  }

  const { data, error } = await supabase
    .from('series_accionarias')
    .select('id, nombre_serie, valor_nominal')
    .eq('sociedad_id', perfil.sociedad_id)
    .order('nombre_serie', { ascending: true });

  if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });
  return new Response(JSON.stringify({ ok: true, series: data ?? [] }), { status: 200, headers: { 'content-type': 'application/json' } });
}

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    const { data: perfil, error: perfilError } = await supabase
      .from('perfiles')
      .select('sociedad_id')
      .eq('id', session.user.id)
      .single();
    if (perfilError || !perfil?.sociedad_id) {
      return new Response(JSON.stringify({ ok: false, error: 'Sociedad no encontrada para el usuario' }), { status: 403, headers: { 'content-type': 'application/json' } });
    }
    // Validar rol administrador
    const { data: adminCheck, error: adminErr } = await supabase
      .from('perfiles')
      .select('id')
      .eq('id', session.user.id)
      .eq('sociedad_id', perfil.sociedad_id)
      .eq('rol', 'Administrador')
      .maybeSingle();
    if (adminErr) return new Response(JSON.stringify({ ok: false, error: adminErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!adminCheck) return new Response(JSON.stringify({ ok: false, error: 'Requiere rol Administrador en esta sociedad' }), { status: 403, headers: { 'content-type': 'application/json' } });

    const body = await request.json();
    const nombre_serie = String(body?.nombre_serie || '').trim();
    const valor_nominal = Number(body?.valor_nominal);
    const acciones_autorizadas = body?.acciones_autorizadas == null || body?.acciones_autorizadas === ''
      ? null
      : Number(body?.acciones_autorizadas);

    if (!nombre_serie) return new Response(JSON.stringify({ ok: false, error: 'nombre_serie requerido' }), { status: 400, headers: { 'content-type': 'application/json' } });
    if (!Number.isFinite(valor_nominal) || valor_nominal <= 0) return new Response(JSON.stringify({ ok: false, error: 'valor_nominal inválido' }), { status: 400, headers: { 'content-type': 'application/json' } });
    if (acciones_autorizadas != null && (!Number.isInteger(acciones_autorizadas) || acciones_autorizadas <= 0)) {
      return new Response(JSON.stringify({ ok: false, error: 'acciones_autorizadas inválido' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    const insert = {
      sociedad_id: perfil.sociedad_id,
      nombre_serie,
      valor_nominal,
      ...(acciones_autorizadas != null ? { acciones_autorizadas } : {}),
    } as any;

    const { data, error } = await supabase
      .from('series_accionarias')
      .insert(insert)
      .select('id')
      .single();

    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ ok: true, serieId: data?.id }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
