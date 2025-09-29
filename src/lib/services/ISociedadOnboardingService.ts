// src/lib/services/ISociedadOnboardingService.ts

// --- Modelos de Datos para el Onboarding ---

export interface DatosNuevaSociedad {
  denominacion: string;
  objeto_social: string;
  fecha_constitucion: Date;
  domicilio_social: string;
  duracion: string;
  capital_social: number;
  datos_rpc: string;
  rfc: string;
}

export interface DatosAdminInicial {
  email: string;
  password_plano: string;
  nombre_completo: string;
}


// --- El Contrato del Servicio de Onboarding ---

export interface ISociedadOnboardingService {
  /**
   * Orquesta el proceso completo de registro de una nueva sociedad mercantil.
   */
  registrarNuevaSociedad(
    datosSociedad: DatosNuevaSociedad,
    datosAdmin: DatosAdminInicial
  ): Promise<string>; // Devuelve el nuevo sociedad_id

}