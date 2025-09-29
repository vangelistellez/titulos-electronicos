import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    const body = await request.json();
    const tituloId = String(body?.tituloId || '');
    const haciaAccionistaId = String(body?.haciaAccionistaId || '');
    const cantidad = Number(body?.cantidad || 0);
    if (!tituloId || !haciaAccionistaId || !Number.isFinite(cantidad) || cantidad <= 0) {
      return new Response(JSON.stringify({ ok: false, error: 'Parámetros inválidos' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    // Obtener sociedad y validar endoso a sí mismo
    const { data: t, error: tErr } = await supabase
      .from('titulos_accionarios')
      .select('accionista_id, sociedad_id')
      .eq('id', tituloId)
      .maybeSingle();
    if (tErr) return new Response(JSON.stringify({ ok: false, error: tErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!t) return new Response(JSON.stringify({ ok: false, error: 'Título no encontrado' }), { status: 404, headers: { 'content-type': 'application/json' } });
    if (t.accionista_id && String(t.accionista_id) === haciaAccionistaId) {
      return new Response(JSON.stringify({ ok: false, error: 'No puedes endosar a la misma persona' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    // Validar que el ejecutor sea Administrador de la sociedad del título
    const { data: adminCheck, error: adminErr } = await supabase
      .from('perfiles')
      .select('id')
      .eq('id', session.user.id)
      .eq('sociedad_id', t.sociedad_id)
      .eq('rol', 'Administrador')
      .maybeSingle();
    if (adminErr) return new Response(JSON.stringify({ ok: false, error: adminErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!adminCheck) return new Response(JSON.stringify({ ok: false, error: 'Requiere rol Administrador en esta sociedad' }), { status: 403, headers: { 'content-type': 'application/json' } });

    // Llamar RPC endosar_titulo para que la BD haga la operación atómica
    const { data, error } = await supabase.rpc('endosar_titulo', {
      p_titulo_id: tituloId,
      p_hacia_accionista_id: haciaAccionistaId,
      p_cantidad: cantidad,
    });
    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });

    return new Response(JSON.stringify({ ok: true, result: data }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
