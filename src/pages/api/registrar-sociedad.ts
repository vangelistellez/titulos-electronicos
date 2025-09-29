import type { APIContext } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase';
import { SupabaseOnboardingServiceRpc } from '../../lib/services/SupabaseOnboardingServiceRpc';

export async function POST({ request, cookies }: APIContext) {
  try {
    const payload = await request.json();
    // Esperamos payload.sociedad y payload.admin
    const s = payload?.sociedad ?? {};
    const a = payload?.admin ?? {};

    // Validaciones mínimas
    const required = ['denominacion','rfc','objeto_social','fecha_constitucion','domicilio_social','duracion','capital_social','datos_rpc'];
    for (const k of required) {
      if (s[k] === undefined || s[k] === null || s[k] === '') {
        return new Response(JSON.stringify({ ok: false, error: `Falta campo sociedad.${k}` }), { status: 400, headers: { 'content-type': 'application/json' } });
      }
    }
    if (!a?.email || !a?.password_plano || !a?.nombre_completo) {
      return new Response(JSON.stringify({ ok: false, error: 'Faltan campos de admin' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }

    const supabase = createSupabaseServerClient(cookies);
    const service = new SupabaseOnboardingServiceRpc(supabase);

    // Construimos tipos correctos
    const datosSociedad = {
      denominacion: String(s.denominacion),
      objeto_social: String(s.objeto_social),
      fecha_constitucion: new Date(String(s.fecha_constitucion)),
      domicilio_social: String(s.domicilio_social),
      duracion: String(s.duracion),
      capital_social: Number(s.capital_social),
      datos_rpc: String(s.datos_rpc),
      rfc: String(s.rfc),
    };
    const datosAdmin = {
      email: String(a.email),
      password_plano: String(a.password_plano),
      nombre_completo: String(a.nombre_completo),
    };

    const sociedadId = await service.registrarNuevaSociedad(datosSociedad, datosAdmin);

    return new Response(JSON.stringify({ ok: true, sociedadId }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    return new Response(JSON.stringify({ ok: false, error: message }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
