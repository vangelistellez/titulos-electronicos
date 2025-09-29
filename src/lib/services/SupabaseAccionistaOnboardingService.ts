// src/lib/services/SupabaseAccionistaOnboardingService.ts

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  IAccionistaOnboardingService,
  DatosPersonaFisica,
  DatosPersonaMoral,
} from './IAccionistaOnboardingService';

export class SupabaseAccionistaOnboardingService implements IAccionistaOnboardingService {
  
  constructor(private supabase: SupabaseClient) {}

  async registrarNuevaPersonaFisica(
    sociedadId: string,
    datos: DatosPersonaFisica
  ): Promise<string> {
    
    // PASO 1: Crear el registro principal en la tabla 'accionistas'
    const { data: accionistaData, error: accionistaError } = await this.supabase
      .from('accionistas')
      .insert({
        sociedad_id: sociedadId,
        tipo_persona: 'Física',
      })
      .select('id')
      .single();

    if (accionistaError || !accionistaData) {
      console.error("Error al crear el registro del accionista:", accionistaError);
      throw new Error('No se pudo crear el registro principal del accionista.');
    }

    const nuevoAccionistaId = accionistaData.id;

    // PASO 2: Crear el perfil detallado en 'perfiles_personas_fisicas'
    const { error: perfilError } = await this.supabase
      .from('perfiles_personas_fisicas')
      .insert({
        accionista_id: nuevoAccionistaId,
        ...datos // Usamos el "spread operator" para pasar todos los datos del formulario
      });

    if (perfilError) {
      console.error("Error al crear el perfil de la persona física:", perfilError);
      // Aquí deberíamos borrar el registro 'accionista' creado para no dejar datos huérfanos.
      throw new Error('No se pudo crear el perfil detallado del accionista.');
    }

    return nuevoAccionistaId;
  }

  async registrarNuevaPersonaMoral(
    sociedadId: string,
    datos: DatosPersonaMoral
  ): Promise<string> {
    
    // El proceso es idéntico, pero apunta a la tabla de perfiles de personas morales.

    // PASO 1: Crear el registro principal en la tabla 'accionistas'
    const { data: accionistaData, error: accionistaError } = await this.supabase
      .from('accionistas')
      .insert({
        sociedad_id: sociedadId,
        tipo_persona: 'Moral',
      })
      .select('id')
      .single();

    if (accionistaError || !accionistaData) {
      console.error("Error al crear el registro del accionista:", accionistaError);
      throw new Error('No se pudo crear el registro principal del accionista.');
    }

    const nuevoAccionistaId = accionistaData.id;

    // PASO 2: Crear el perfil detallado en 'perfiles_personas_morales'
    const { error: perfilError } = await this.supabase
      .from('perfiles_personas_morales')
      .insert({
        accionista_id: nuevoAccionistaId,
        ...datos
      });

    if (perfilError) {
      console.error("Error al crear el perfil de la persona moral:", perfilError);
      throw new Error('No se pudo crear el perfil detallado del accionista.');
    }

    return nuevoAccionistaId;
  }
}