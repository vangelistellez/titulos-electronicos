import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';
import { SupabaseAccionistaOnboardingService } from '../../lib/services/SupabaseAccionistaOnboardingService';

export async function POST({ request, cookies }: APIContext) {
  try {
    const supabase = createSupabaseServerClient(cookies);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { 'content-type': 'application/json' } });
    }

    const payload = await request.json();
    // Derivar sociedadId del perfil del usuario autenticado
    const { data: perfil, error: perfilError } = await supabase
      .from('perfiles')
      .select('sociedad_id')
      .eq('id', session.user.id)
      .single();
    if (perfilError || !perfil?.sociedad_id) {
      return new Response(JSON.stringify({ ok: false, error: 'No se encontró sociedad asociada al usuario' }), { status: 403, headers: { 'content-type': 'application/json' } });
    }
    // Validar que el ejecutor sea Administrador de la sociedad
    const { data: adminCheck, error: adminErr } = await supabase
      .from('perfiles')
      .select('id')
      .eq('id', session.user.id)
      .eq('sociedad_id', perfil.sociedad_id)
      .eq('rol', 'Administrador')
      .maybeSingle();
    if (adminErr) {
      return new Response(JSON.stringify({ ok: false, error: adminErr.message }), { status: 500, headers: { 'content-type': 'application/json' } });
    }
    if (!adminCheck) {
      return new Response(JSON.stringify({ ok: false, error: 'Requiere rol Administrador en esta sociedad' }), { status: 403, headers: { 'content-type': 'application/json' } });
    }
    const sociedadId = String(perfil.sociedad_id);
    const tipo = String(payload?.tipo || '').toLowerCase(); // 'fisica' | 'moral'
    const datos = payload?.datos ?? {};

    if (tipo !== 'fisica' && tipo !== 'moral') {
      return new Response(JSON.stringify({ ok: false, error: 'Tipo inválido: use "fisica" o "moral"' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    const service = new SupabaseAccionistaOnboardingService(supabase);

    if (tipo === 'fisica') {
      const required = [
        'nombre_completo', 'fecha_nacimiento', 'nacionalidad',
        'actividad_economica', 'domicilio', 'correo_electronico', 'telefono',
      ];
      for (const k of required) {
        if (!datos[k]) {
          return new Response(JSON.stringify({ ok: false, error: `Falta campo datos.${k}` }), { status: 400, headers: { 'content-type': 'application/json' } });
        }
      }
      const datosPF = {
        nombre_completo: String(datos.nombre_completo),
        fecha_nacimiento: new Date(String(datos.fecha_nacimiento)),
        nacionalidad: String(datos.nacionalidad),
        actividad_economica: String(datos.actividad_economica),
        domicilio: String(datos.domicilio),
        correo_electronico: String(datos.correo_electronico),
        telefono: String(datos.telefono),
        rfc: datos.rfc ? String(datos.rfc) : undefined,
        curp: datos.curp ? String(datos.curp) : undefined,
      };
      const accionistaId = await service.registrarNuevaPersonaFisica(sociedadId, datosPF);
      return new Response(JSON.stringify({ ok: true, accionistaId }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    } else {
      const required = [ 'razon_social', 'fecha_constitucion', 'domicilio_fiscal' ];
      for (const k of required) {
        if (!datos[k]) {
          return new Response(JSON.stringify({ ok: false, error: `Falta campo datos.${k}` }), { status: 400, headers: { 'content-type': 'application/json' } });
        }
      }
      const datosPM = {
        razon_social: String(datos.razon_social),
        fecha_constitucion: new Date(String(datos.fecha_constitucion)),
        domicilio_fiscal: String(datos.domicilio_fiscal),
        rfc: datos.rfc ? String(datos.rfc) : undefined,
      };
      const accionistaId = await service.registrarNuevaPersonaMoral(sociedadId, datosPM);
      return new Response(JSON.stringify({ ok: true, accionistaId }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
