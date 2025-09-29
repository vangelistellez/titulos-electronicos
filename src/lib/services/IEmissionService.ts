// src/lib/services/IEmissionService.ts

// Datos necesarios para emitir un nuevo título accionario
export interface DatosNuevaEmision {
  sociedadId: string;
  accionistaId: string;
  serieId: string;
  numero_acciones: number;
  monto_exhibido?: number;
}

// Resultado que regresa el proceso de emisión
export interface ResultadoEmision {
  // Dependiendo de la BD puede ser UUID (string) o entero
  tituloId: string | number;
  documentoHash: string;
  ipfsCid: string;
  txHashEthereum: string;
  pdfSignedUrl?: string;
}

// Contrato del servicio de emisión
export interface IEmissionService {
  emitirNuevoTitulo(datos: DatosNuevaEmision): Promise<ResultadoEmision>;
}
