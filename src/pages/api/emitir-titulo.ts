import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';
import { SupabaseEmissionService } from '../../lib/services/SupabaseEmissionService';

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });
    }

    // Derivar sociedadId del perfil del usuario autenticado
    const { data: perfil, error: perfilError } = await supabase
      .from('perfiles')
      .select('sociedad_id')
      .eq('id', session.user.id)
      .single();
    if (perfilError || !perfil?.sociedad_id) {
      return new Response(JSON.stringify({ ok: false, error: 'No se encontró sociedad asociada al usuario' }), { status: 403, headers: { 'content-type': 'application/json' } });
    }

    const sociedadId = String(perfil.sociedad_id);

    const payload = await request.json();
    const accionistaId = String(payload?.accionistaId || '');
    const serieId = String(payload?.serieId || '');
    const numero_acciones_raw = payload?.numero_acciones;
    const monto_exhibido_raw = payload?.monto_exhibido;

    if (!accionistaId) return new Response(JSON.stringify({ ok: false, error: 'Falta accionistaId' }), { status: 400, headers: { 'content-type': 'application/json' } });
    if (!serieId) return new Response(JSON.stringify({ ok: false, error: 'Falta serieId' }), { status: 400, headers: { 'content-type': 'application/json' } });
    const numero_acciones = Number(numero_acciones_raw);
    if (!Number.isFinite(numero_acciones) || numero_acciones <= 0) {
      return new Response(JSON.stringify({ ok: false, error: 'numero_acciones inválido' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }
    const monto_exhibido = monto_exhibido_raw == null || monto_exhibido_raw === ''
      ? undefined
      : Number(monto_exhibido_raw);
    if (monto_exhibido != null && !Number.isFinite(monto_exhibido)) {
      return new Response(JSON.stringify({ ok: false, error: 'monto_exhibido inválido' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    const service = new SupabaseEmissionService(supabase);
    const result = await service.emitirNuevoTitulo({
      sociedadId,
      accionistaId,
      serieId,
      numero_acciones,
      monto_exhibido,
    });

    return new Response(JSON.stringify({ ok: true, ...result }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
