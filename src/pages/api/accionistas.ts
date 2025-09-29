import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';

export async function GET({ cookies }: APIContext) {
  const supabase = createSupabaseServerClient(cookies);
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });

  // Obtener sociedad desde el perfil del usuario
  const { data: perfil, error: perfilError } = await supabase
    .from('perfiles')
    .select('sociedad_id')
    .eq('id', session.user.id)
    .single();
  if (perfilError || !perfil?.sociedad_id) {
    return new Response(JSON.stringify({ ok: false, error: 'Sociedad no encontrada para el usuario' }), { status: 403, headers: { 'content-type': 'application/json' } });
  }

  // Listar accionistas de la sociedad con nombres legibles
  const { data, error } = await supabase
    .from('accionistas')
    .select(`
      id,
      tipo_persona,
      perfiles_personas_fisicas ( nombre_completo ),
      perfiles_personas_morales ( razon_social )
    `)
    .eq('sociedad_id', perfil.sociedad_id)
    .order('id', { ascending: true });

  if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { 'content-type': 'application/json' } });

  const safe = (data ?? []).map((row: any) => {
    const pf = Array.isArray(row.perfiles_personas_fisicas)
      ? row.perfiles_personas_fisicas[0]
      : row.perfiles_personas_fisicas;
    const pm = Array.isArray(row.perfiles_personas_morales)
      ? row.perfiles_personas_morales[0]
      : row.perfiles_personas_morales;
    const nombre = row.tipo_persona === 'Física'
      ? (pf?.nombre_completo ?? 'Persona Física')
      : (pm?.razon_social ?? 'Persona Moral');
    return { id: row.id, nombre, tipo_persona: row.tipo_persona };
  });

  return new Response(
    JSON.stringify({ ok: true, accionistas: safe }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}
