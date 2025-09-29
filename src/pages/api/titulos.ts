import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function GET({ cookies, url }: APIContext) {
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

    // Intentamos usar la vista vw_titulos_detalle (con RLS en base tables)
    // Si no existe, caemos al select con joins como fallback.
    let list: any[] = [];
    const q = (url.searchParams.get('q') || '').trim();
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || 10)));
    const sortByParam = (url.searchParams.get('sortBy') || 'fecha').toLowerCase();
    const sortDirParam = (url.searchParams.get('sortDir') || 'desc').toLowerCase();
    const sortBy = sortByParam === 'folio' ? 'folio' : 'fecha_emision';
    const ascending = sortDirParam === 'asc';
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let total: number | null = null;

    try {
      let viewQuery = supabase
        .from('vw_titulos_detalle')
        .select('id, fecha_emision, numero_acciones, folio, sociedad, nombre_serie, valor_nominal, tipo_persona, accionista', { count: 'exact' })
        .order(sortBy, { ascending })
        .range(from, to);

      if (q) {
        // Buscar por accionista o nombre de serie (ilike)
        // PostgREST or() syntax uses ilike.*term*
        viewQuery = viewQuery.or(`accionista.ilike.*${q}*,nombre_serie.ilike.*${q}*`);
      }

      const { data: viewData, error: viewErr, count } = await viewQuery;

      if (!viewErr && viewData) {
        total = count ?? null;
        list = viewData.map((row: any) => {
          const monto_total = row.valor_nominal != null && row.numero_acciones != null
            ? Number(row.valor_nominal) * Number(row.numero_acciones)
            : null;
          return {
            id: row.id,
            fecha_emision: row.fecha_emision,
            numero_acciones: row.numero_acciones,
            serie: row.nombre_serie,
            valor_nominal: row.valor_nominal,
            accionista: row.accionista,
            folio: row.folio,
            monto_total,
          };
        });
      } else {
        // Fallback a joins si la vista no existe
        const { data, error } = await supabase
          .from('titulos_accionarios')
          .select(`
            id,
            fecha_emision,
            numero_acciones,
            folio,
            accionistas (
              tipo_persona,
              perfiles_personas_fisicas ( nombre_completo ),
              perfiles_personas_morales ( razon_social )
            ),
            series_accionarias ( nombre_serie, valor_nominal )
          `)
          .eq('sociedad_id', perfil.sociedad_id)
          .order(sortBy, { ascending })
          .range(from, to);

        if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });

        list = (data ?? []).map((row: any) => {
          const series = Array.isArray(row.series_accionarias) ? row.series_accionarias[0] : row.series_accionarias;
          const accionistaRaw = Array.isArray(row.accionistas) ? row.accionistas[0] : row.accionistas;
          const pf = accionistaRaw?.perfiles_personas_fisicas;
          const pm = accionistaRaw?.perfiles_personas_morales;
          const pfOne = Array.isArray(pf) ? pf[0] : pf;
          const pmOne = Array.isArray(pm) ? pm[0] : pm;

          const accionistaNombre = accionistaRaw?.tipo_persona === 'Física'
            ? (pfOne?.nombre_completo ?? 'Persona Física')
            : (pmOne?.razon_social ?? 'Persona Moral');
          const valor_nominal = series?.valor_nominal ?? null;
          const monto_total = valor_nominal != null && row.numero_acciones != null
            ? Number(valor_nominal) * Number(row.numero_acciones)
            : null;

          return {
            id: row.id,
            fecha_emision: row.fecha_emision,
            numero_acciones: row.numero_acciones,
            serie: series?.nombre_serie ?? 'N/D',
            valor_nominal,
            accionista: accionistaNombre,
            folio: row.folio ?? null,
            monto_total,
          };
        });
      }
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), { status: 500, headers: { 'content-type': 'application/json' } });
    }

    return new Response(JSON.stringify({ ok: true, titulos: list, page, pageSize, total }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
