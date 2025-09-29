import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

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

    const { data: soc, error } = await supabase
      .from('sociedades')
      .select('id, denominacion, rfc, objeto_social, fecha_constitucion, domicilio_social, duracion, capital_social, datos_rpc')
      .eq('id', perfil.sociedad_id)
      .maybeSingle();
    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!soc) return new Response(JSON.stringify({ ok: false, error: 'Sociedad no encontrada' }), { status: 404, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ ok: true, sociedad: soc }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}

export async function PATCH({ request, cookies }: APIContext) {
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

    // Require rol Admin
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
    const update: any = {};
    const fields = ['denominacion','rfc','objeto_social','fecha_constitucion','domicilio_social','duracion','capital_social','datos_rpc'];
    for (const f of fields) {
      if (body[f] !== undefined) update[f] = body[f];
    }
    if (update.capital_social != null) update.capital_social = Number(update.capital_social);
    if (update.fecha_constitucion) update.fecha_constitucion = new Date(update.fecha_constitucion).toISOString();

    const { error } = await supabase
      .from('sociedades')
      .update(update)
      .eq('id', perfil.sociedad_id);
    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
