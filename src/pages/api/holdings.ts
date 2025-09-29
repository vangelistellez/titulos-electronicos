import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function GET({ cookies }: APIContext) {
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

    // Traer títulos vigentes y datos de serie + nombre del accionista
    const { data: titulos, error } = await supabase
      .from('titulos_accionarios')
      .select(`
        id,
        accionista_id,
        serie_id,
        numero_acciones,
        estatus,
        accionistas ( tipo_persona, perfiles_personas_fisicas (nombre_completo), perfiles_personas_morales (razon_social) ),
        series_accionarias ( nombre_serie )
      `)
      .eq('sociedad_id', perfil.sociedad_id)
      .eq('estatus', 'VIGENTE');

    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });

    const holdingsMap = new Map<string, { accionista_id: string; nombre: string; series: Array<{ serie_id: string; nombre_serie: string; acciones: number }>; total: number }>();
    const serieNameMap = new Map<string, string>();

    for (const row of titulos ?? []) {
      const acc = Array.isArray((row as any).accionistas) ? (row as any).accionistas[0] : (row as any).accionistas;
      const pf = acc?.perfiles_personas_fisicas;
      const pm = acc?.perfiles_personas_morales;
      const pfOne = Array.isArray(pf) ? pf[0] : pf;
      const pmOne = Array.isArray(pm) ? pm[0] : pm;
      const nombre = acc?.tipo_persona === 'Física' ? (pfOne?.nombre_completo ?? 'Persona Física') : (pmOne?.razon_social ?? 'Persona Moral');
      const serie = Array.isArray((row as any).series_accionarias) ? (row as any).series_accionarias[0] : (row as any).series_accionarias;
      const serieNombre = serie?.nombre_serie ?? 'N/D';
      serieNameMap.set((row as any).serie_id, serieNombre);

      const key = String((row as any).accionista_id);
      if (!holdingsMap.has(key)) {
        holdingsMap.set(key, { accionista_id: key, nombre, series: [], total: 0 });
      }
      const entry = holdingsMap.get(key)!;
      const serieEntry = entry.series.find((s) => s.serie_id === (row as any).serie_id);
      if (serieEntry) {
        serieEntry.acciones += Number((row as any).numero_acciones || 0);
      } else {
        entry.series.push({ serie_id: (row as any).serie_id, nombre_serie: serieNombre, acciones: Number((row as any).numero_acciones || 0) });
      }
      entry.total += Number((row as any).numero_acciones || 0);
    }

    const conAcciones = Array.from(holdingsMap.values()).sort((a, b) => b.total - a.total);

    // Accionistas sin acciones
    const { data: accList, error: accErr } = await supabase
      .from('accionistas')
      .select('id, tipo_persona, perfiles_personas_fisicas (nombre_completo), perfiles_personas_morales (razon_social)')
      .eq('sociedad_id', perfil.sociedad_id);
    if (accErr) return new Response(JSON.stringify({ ok: false, error: accErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });

    const conIds = new Set(conAcciones.map((x) => x.accionista_id));
    const sinAcciones = (accList ?? []).filter((row: any) => !conIds.has(row.id)).map((row: any) => {
      const pf = row.perfiles_personas_fisicas;
      const pm = row.perfiles_personas_morales;
      const pfOne = Array.isArray(pf) ? pf[0] : pf;
      const pmOne = Array.isArray(pm) ? pm[0] : pm;
      const nombre = row.tipo_persona === 'Física' ? (pfOne?.nombre_completo ?? 'Persona Física') : (pmOne?.razon_social ?? 'Persona Moral');
      return { accionista_id: row.id, nombre };
    });

    return new Response(JSON.stringify({ ok: true, conAcciones, sinAcciones }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500 });
  }
}
