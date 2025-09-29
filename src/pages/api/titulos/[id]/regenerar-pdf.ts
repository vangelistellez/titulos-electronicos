import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../../../lib/supabase';
import { createTituloPDF } from '../../../../lib/utils/pdfGenerator';
import { createHash } from 'crypto';

export async function POST({ params, cookies }: APIContext) {
  try {
    const id = params.id ? String(params.id) : '';
    if (!id) return new Response(JSON.stringify({ ok: false, error: 'Falta id' }), { status: 400, headers: { 'content-type': 'application/json' } });

    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    // Cargar datos del título para el PDF
    const { data: titulo, error: fetchError } = await supabase
      .from('titulos_accionarios')
      .select(`
        id,
        fecha_emision,
        numero_acciones,
        sociedad_id,
        sociedades (denominacion, rfc),
        accionistas ( perfiles_personas_fisicas (nombre_completo) ),
        series_accionarias (nombre_serie, valor_nominal)
      `)
      .eq('id', id)
      .single();

    if (fetchError || !titulo) {
      return new Response(JSON.stringify({ ok: false, error: 'Título no encontrado' }), { status: 404, headers: { 'content-type': 'application/json' } });
    }

    // Verificar rol administrador en la sociedad del título
    const sociedadId = (titulo as any).sociedad_id as string | undefined;
    if (!sociedadId) {
      return new Response(JSON.stringify({ ok: false, error: 'Título sin sociedad asociada' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }
    const { data: adminCheck, error: adminErr } = await supabase
      .from('perfiles')
      .select('id')
      .eq('id', session.user.id)
      .eq('sociedad_id', sociedadId)
      .eq('rol', 'Administrador')
      .maybeSingle();
    if (adminErr) return new Response(JSON.stringify({ ok: false, error: adminErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    if (!adminCheck) return new Response(JSON.stringify({ ok: false, error: 'Requiere rol Administrador en esta sociedad' }), { status: 403, headers: { 'content-type': 'application/json' } });

    const sociedades: any = (titulo as any).sociedades;
    const sociedad = Array.isArray(sociedades) ? sociedades[0] : sociedades;
    const series: any = (titulo as any).series_accionarias;
    const serie = Array.isArray(series) ? series[0] : series;
    const accionistas: any = (titulo as any).accionistas;
    const accionista = Array.isArray(accionistas) ? accionistas[0] : accionistas;
    const pfs: any = accionista?.perfiles_personas_fisicas;
    const perfilPF = Array.isArray(pfs) ? pfs[0] : pfs;

    const pdfBytes = await createTituloPDF({
      sociedadNombre: sociedad?.denominacion ?? 'N/D',
      sociedadRfc: sociedad?.rfc ?? 'N/D',
      accionistaNombre: perfilPF?.nombre_completo ?? 'N/D',
      numeroAcciones: (titulo as any).numero_acciones,
      valorNominal: serie?.valor_nominal ?? 0,
      serieNombre: serie?.nombre_serie ?? 'N/D',
      numeroTitulo: String((titulo as any).id),
      fechaEmision: new Date((titulo as any).fecha_emision).toLocaleDateString('es-MX'),
    });

    const sha256 = createHash('sha256').update(pdfBytes).digest('hex');
    const filePath = `${id}.pdf`;
    const { error: uploadError } = await supabase
      .storage
      .from('titulos')
      .upload(filePath, pdfBytes, { contentType: 'application/pdf', upsert: true });
    if (uploadError) {
      return new Response(JSON.stringify({ ok: false, error: uploadError.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    }

    // Calcular versión siguiente
    const { data: maxRow } = await supabase
      .from('titulos_documentos')
      .select('version')
      .eq('titulo_id', id)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();
    // Si no existe versión previa, comenzar en 1; de lo contrario, incrementar
    const nextVersion = (maxRow?.version ?? 0) + 1;

    const { error: insErr } = await supabase
      .from('titulos_documentos')
      .insert({ titulo_id: id, storage_key: filePath, sha256, version: nextVersion, firmado: false });
    if (insErr) {
      // No bloqueamos por error de metadatos, pero reportamos
      console.warn('Error insertando nuevo registro en titulos_documentos:', insErr);
    }

    const { data: signed, error: signedErr } = await supabase
      .storage
      .from('titulos')
      .createSignedUrl(filePath, 3600);
    if (signedErr) {
      return new Response(JSON.stringify({ ok: true, version: nextVersion, signedUrl: null }), { status: 200, headers: { 'content-type': 'application/json' } });
    }

    return new Response(JSON.stringify({ ok: true, version: nextVersion, signedUrl: signed?.signedUrl ?? null }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
