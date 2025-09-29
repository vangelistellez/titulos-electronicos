// src/lib/services/SupabaseOnboardingServiceRpc.ts
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  DatosAdminInicial,
  DatosNuevaSociedad,
  ISociedadOnboardingService,
} from './ISociedadOnboardingService';

/**
 * Implementación de ISociedadOnboardingService basada en el RPC existente
 * `crear_sociedad_y_perfil` para mantenerse alineado con la lógica de BD.
 */
export class SupabaseOnboardingServiceRpc implements ISociedadOnboardingService {
  constructor(private supabase: SupabaseClient) {}

  async registrarNuevaSociedad(
    datosSociedad: DatosNuevaSociedad,
    datosAdmin: DatosAdminInicial,
  ): Promise<string> {
    // 1) Crear usuario administrador
    const { data: authData, error: authError } = await this.supabase.auth.signUp({
      email: datosAdmin.email,
      password: datosAdmin.password_plano,
    });
    if (authError || !authData.user) {
      throw new Error('No se pudo registrar al usuario administrador: ' + (authError?.message ?? 'Desconocido'));
    }

    // 2) Invocar RPC que crea sociedad + perfil de admin
    const { data: nuevaSociedadId, error: rpcError } = await this.supabase
      .rpc('crear_sociedad_y_perfil', {
        datos_sociedad: datosSociedad,
        admin_id: authData.user.id,
        admin_nombre: datosAdmin.nombre_completo,
        admin_rol: 'Administrador',
      });

    if (rpcError) {
      throw new Error('No se pudo crear la sociedad y el perfil: ' + rpcError.message);
    }
    return String(nuevaSociedadId);
  }
}

