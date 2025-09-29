import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../../../lib/supabase';

export async function GET({ params, cookies }: APIContext) {
  try {
    const id = params.id ? String(params.id) : '';
    if (!id) return new Response(JSON.stringify({ ok: false, error: 'Falta id' }), { status: 400, headers: { 'content-type': 'application/json' } });

    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    // Movimientos del título con nombres legibles de desde/hacia
    const { data, error } = await supabase
      .from('movimientos_titulo')
      .select(`
        id,
        tipo,
        cantidad,
        fecha,
        actor_user_id,
        desde_accionista_id,
        hacia_accionista_id,
        desde:accionistas!movimientos_titulo_desde_accionista_id_fkey (
          tipo_persona,
          perfiles_personas_fisicas ( nombre_completo ),
          perfiles_personas_morales ( razon_social )
        ),
        hacia:accionistas!movimientos_titulo_hacia_accionista_id_fkey (
          tipo_persona,
          perfiles_personas_fisicas ( nombre_completo ),
          perfiles_personas_morales ( razon_social )
        )
      `)
      .eq('titulo_id', id)
      .order('fecha', { ascending: false });

    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });

    const list = (data ?? []).map((row: any) => {
      const d = Array.isArray(row.desde) ? row.desde[0] : row.desde;
      const h = Array.isArray(row.hacia) ? row.hacia[0] : row.hacia;
      const desdeNombre = d?.tipo_persona === 'Física' ? d?.perfiles_personas_fisicas?.[0]?.nombre_completo : d?.perfiles_personas_morales?.[0]?.razon_social;
      const haciaNombre = h?.tipo_persona === 'Física' ? h?.perfiles_personas_fisicas?.[0]?.nombre_completo : h?.perfiles_personas_morales?.[0]?.razon_social;
      return {
        id: row.id,
        tipo: row.tipo,
        cantidad: row.cantidad,
        fecha: row.fecha,
        actor_user_id: row.actor_user_id,
        desde_accionista_id: row.desde_accionista_id,
        hacia_accionista_id: row.hacia_accionista_id,
        desde_nombre: desdeNombre ?? null,
        hacia_nombre: haciaNombre ?? null,
      };
    });

    return new Response(JSON.stringify({ ok: true, movimientos: list }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
