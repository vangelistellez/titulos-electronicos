// src/lib/services/SupabaseOnboardingService.ts

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  DatosAdminInicial,
  DatosNuevaSociedad,
  ISociedadOnboardingService,
} from './ISociedadOnboardingService';

export class SupabaseOnboardingService implements ISociedadOnboardingService {
  
  // Hacemos que el servicio reciba el cliente de Supabase desde fuera
  constructor(private supabase: SupabaseClient) {}

  async registrarNuevaSociedad(
    datosSociedad: DatosNuevaSociedad,
    datosAdmin: DatosAdminInicial
  ): Promise<string> {
    
    // --- PASO 1: Crear el usuario ---
    const { data: authData, error: authError } = await this.supabase.auth.signUp({
      email: datosAdmin.email,
      password: datosAdmin.password_plano,
    });

    if (authError || !authData.user) {
      console.error('Error al crear el usuario:', authError);
      throw new Error('No se pudo registrar al usuario administrador.');
    }
    const nuevoUsuarioId = authData.user.id;

    // --- PASO 2: Insertar la sociedad ---
    const { data: sociedadData, error: sociedadError } = await this.supabase
      .from('sociedades')
      .insert([datosSociedad])
      .select('id')
      .single();

    if (sociedadError || !sociedadData) {
      console.error('Error al crear la sociedad:', sociedadError);
      throw new Error('No se pudo registrar la sociedad.');
    }
    const nuevaSociedadId = sociedadData.id;

    // --- PASO 3: Vincular en 'perfiles' ---
    const { error: perfilError } = await this.supabase.from('perfiles').insert([
      {
        id: nuevoUsuarioId,
        sociedad_id: nuevaSociedadId,
        nombre_completo: datosAdmin.nombre_completo,
        rol: 'Administrador',
      },
    ]);

    if (perfilError) {
      console.error('Error al crear el perfil:', perfilError);
      throw new Error('No se pudo vincular al usuario con la sociedad.');
    }
    
    return nuevaSociedadId;
  }
}
