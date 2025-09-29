// src/lib/services/IAccionistaOnboardingService.ts

// Importamos los tipos de datos que necesitaremos.
// (Estos deberían definirse en un archivo central de tipos más adelante,
// pero por ahora los declaramos aquí para mayor claridad).

export interface DatosPersonaFisica {
  nombre_completo: string;
  fecha_nacimiento: Date;
  nacionalidad: string;
  actividad_economica: string;
  domicilio: string;
  correo_electronico: string;
  telefono: string;
  rfc?: string; // Opcional
  curp?: string; // Opcional
  // ... y el resto de los campos de KYC que definimos.
}

export interface DatosPersonaMoral {
  razon_social: string;
  fecha_constitucion: Date;
  domicilio_fiscal: string;
  rfc?: string;
  // ... y el resto de los campos de KYC para personas morales.
}


// --- El Contrato del Servicio de Onboarding de Accionistas ---

export interface IAccionistaOnboardingService {

  /**
   * Registra a una nueva Persona Física como accionista de una sociedad.
   * Crea el registro en 'accionistas' y en 'perfiles_personas_fisicas'.
   * @param sociedadId - El ID de la sociedad a la que se unirá el accionista.
   * @param datos - La información del expediente KYC de la persona física.
   * @returns La promesa de que se obtendrá el ID del nuevo accionista.
   */
  registrarNuevaPersonaFisica(
    sociedadId: string,
    datos: DatosPersonaFisica
  ): Promise<string>; // Devuelve el nuevo accionista_id

  /**
   * Registra a una nueva Persona Moral como accionista de una sociedad.
   * Crea el registro en 'accionistas' y en 'perfiles_personas_morales'.
   * @param sociedadId - El ID de la sociedad a la que se unirá el accionista.
   * @param datos - La información del expediente KYC de la persona moral.
   * @returns La promesa de que se obtendrá el ID del nuevo accionista.
   */
  registrarNuevaPersonaMoral(
    sociedadId: string,
    datos: DatosPersonaMoral
  ): Promise<string>; // Devuelve el nuevo accionista_id
}