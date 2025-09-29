import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../../../lib/supabase';

export async function GET({ params, url, cookies }: APIContext) {
  try {
    const id = params.id ? String(params.id) : '';
    if (!id) return new Response(JSON.stringify({ ok: false, error: 'Falta id' }), { status: 400, headers: { 'content-type': 'application/json' } });

    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

    // TTL opcional en segundos (mín 60, máx 86400 = 24h)
    const ttlParam = url.searchParams.get('ttl');
    let ttl = Number(ttlParam ?? 3600);
    if (!Number.isFinite(ttl)) ttl = 3600;
    ttl = Math.max(60, Math.min(86400, ttl));

    const filePath = `${id}.pdf`;
    const { data, error } = await supabase
      .storage
      .from('titulos')
      .createSignedUrl(filePath, ttl);

    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });

    return new Response(
      JSON.stringify({ ok: true, signedUrl: data?.signedUrl ?? null, ttl }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
