import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

function csvEscape(val: any): string {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (/[",\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

export async function GET({ cookies, url }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response('No autorizado', { status: 401 });

    const { data: perfil, error: perfilError } = await supabase
      .from('perfiles')
      .select('sociedad_id')
      .eq('id', session.user.id)
      .single();
    if (perfilError || !perfil?.sociedad_id) {
      return new Response('Sociedad no encontrada para el usuario', { status: 403 });
    }

    const q = (url.searchParams.get('q') || '').trim();
    const sortByParam = (url.searchParams.get('sortBy') || 'fecha_emision').toLowerCase();
    const sortDirParam = (url.searchParams.get('sortDir') || 'desc').toLowerCase();
    const sortBy = sortByParam === 'folio' ? 'folio' : 'fecha_emision';
    const ascending = sortDirParam === 'asc';
    const limit = Math.min(10000, Math.max(1, Number(url.searchParams.get('limit') || 5000)));

    let list: any[] = [];

    // Preferimos la vista si existe
    let viewOk = false;
    try {
      let viewQuery = supabase
        .from('vw_titulos_detalle')
        .select('id, fecha_emision, numero_acciones, folio, sociedad, nombre_serie, valor_nominal, tipo_persona, accionista')
        .order(sortBy, { ascending })
        .limit(limit);
      if (q) {
        viewQuery = viewQuery.or(`accionista.ilike.*${q}*,nombre_serie.ilike.*${q}*`);
      }
      const { data: viewData, error: viewErr } = await viewQuery;
      if (!viewErr && viewData) {
        viewOk = true;
        list = viewData.map((row: any) => {
          const monto_total = row.valor_nominal != null && row.numero_acciones != null
            ? Number(row.valor_nominal) * Number(row.numero_acciones)
            : null;
          return {
            id: row.id,
            fecha_emision: row.fecha_emision,
            folio: row.folio,
            accionista: row.accionista,
            serie: row.nombre_serie,
            numero_acciones: row.numero_acciones,
            valor_nominal: row.valor_nominal,
            monto_total,
          };
        });
      }
    } catch {}

    if (!viewOk) {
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
        .limit(limit);

      if (error) return new Response(error.message, { status: 500 });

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
          folio: row.folio ?? null,
          accionista: accionistaNombre,
          serie: series?.nombre_serie ?? 'N/D',
          numero_acciones: row.numero_acciones,
          valor_nominal,
          monto_total,
        };
      });
    }

    const headers = ['id','fecha_emision','folio','accionista','serie','numero_acciones','valor_nominal','monto_total'];
    const rows = list.map((r) => [
      r.id,
      r.fecha_emision ? new Date(r.fecha_emision).toISOString() : '',
      r.folio ?? '',
      r.accionista ?? '',
      r.serie ?? '',
      r.numero_acciones ?? '',
      r.valor_nominal ?? '',
      r.monto_total ?? '',
    ]);

    const csv = [headers.map(csvEscape).join(','), ...rows.map((row) => row.map(csvEscape).join(','))].join('\n');

    return new Response(csv, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="titulos.csv"',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(message, { status: 500 });
  }
}

