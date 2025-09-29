// src/lib/services/SupabaseEmissionService.ts

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  IEmissionService,
  DatosNuevaEmision,
  ResultadoEmision,
} from './IEmissionService';
// Importamos nuestro nuevo generador de PDF
import { createTituloPDF } from '../utils/pdfGenerator';
import { createHash } from 'crypto';

export class SupabaseEmissionService implements IEmissionService {
  
  constructor(private supabase: SupabaseClient) {}

  async emitirNuevoTitulo(datos: DatosNuevaEmision): Promise<ResultadoEmision> {
    
    // --- PASO 1: LÓGICA DE BASE DE DATOS (Se mantiene igual) ---
    const { data: nuevoTituloId, error: rpcError } = await this.supabase
      .rpc('emitir_nuevo_titulo', {
        p_sociedad_id: datos.sociedadId,
        p_accionista_id: datos.accionistaId,
        p_serie_id: datos.serieId,
        p_numero_acciones: datos.numero_acciones,
        p_monto_exhibido: datos.monto_exhibido || 0,
      });

    if (rpcError) {
      console.error("Error en la lógica de emisión de base de datos:", rpcError);
      throw new Error(`Error al emitir el título: ${rpcError.message}`);
    }
    if (!nuevoTituloId) {
      throw new Error('No se recibió un ID para el nuevo título.');
    }

    // --- PASO 2: GENERACIÓN DEL DOCUMENTO PDF ---
    
    // 2a. Obtenemos los datos completos para el PDF
    const { data: tituloCompleto, error: fetchError } = await this.supabase
      .from('titulos_accionarios')
      .select(`
        id,
        fecha_emision,
        numero_acciones,
        sociedades (denominacion, rfc),
        accionistas ( perfiles_personas_fisicas (nombre_completo) ),
        series_accionarias (nombre_serie, valor_nominal)
      `)
      .eq('id', nuevoTituloId)
      .single();

    if (fetchError || !tituloCompleto) {
      console.error("Error al obtener los datos del título para el PDF:", fetchError);
      throw new Error('No se pudieron recuperar los datos para generar el PDF.');
    }

    // 2b. Normalizamos relaciones (objeto o arreglo)
    const sociedades: any = tituloCompleto.sociedades;
    const sociedad = Array.isArray(sociedades) ? sociedades[0] : sociedades;

    const series: any = tituloCompleto.series_accionarias;
    const serie = Array.isArray(series) ? series[0] : series;

    const accionistas: any = tituloCompleto.accionistas;
    const accionista = Array.isArray(accionistas) ? accionistas[0] : accionistas;
    const pfs: any = accionista?.perfiles_personas_fisicas;
    const perfilPF = Array.isArray(pfs) ? pfs[0] : pfs;

    // 2c. Generamos PDF y lo persistimos en Storage
    const pdfBytes = await createTituloPDF({
      sociedadNombre: sociedad?.denominacion ?? 'N/D',
      sociedadRfc: sociedad?.rfc ?? 'N/D',
      accionistaNombre: perfilPF?.nombre_completo ?? 'N/D',
      numeroAcciones: tituloCompleto.numero_acciones,
      valorNominal: serie?.valor_nominal ?? 0,
      serieNombre: serie?.nombre_serie ?? 'N/D',
      numeroTitulo: String(tituloCompleto.id),
      fechaEmision: new Date(tituloCompleto.fecha_emision).toLocaleDateString('es-MX'),
    });

    const documentoHash = createHash('sha256').update(pdfBytes).digest('hex');
    // Guardamos el archivo como <tituloId>.pdf en el bucket "titulos"
    const filePath = `${String(nuevoTituloId)}.pdf`;
    const { data: uploadData, error: uploadError } = await this.supabase
      .storage
      .from('titulos')
      .upload(filePath, pdfBytes, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (uploadError) {
      console.error('Error subiendo PDF a Storage:', uploadError);
      // Continuamos, pero marcamos que falta asegurar persistencia. Podríamos lanzar error si es crítico.
    } else {
      console.log(`PDF para el título ${nuevoTituloId} almacenado en Storage en ${filePath}.`);
    }

    // Intentamos generar una URL firmada por 1 hora
    let pdfSignedUrl: string | undefined = undefined;
    try {
      const { data: signed, error: signedErr } = await this.supabase
        .storage
        .from('titulos')
        .createSignedUrl(filePath, 60 * 60);
      if (signedErr) {
        console.warn('No se pudo generar URL firmada del PDF:', signedErr);
      } else if (signed?.signedUrl) {
        pdfSignedUrl = signed.signedUrl;
      }
    } catch (e) {
      console.warn('Excepción creando URL firmada del PDF:', e);
    }

    // Registrar metadatos de documento (versionado y trazabilidad)
    try {
      const { error: docErr } = await this.supabase
        .from('titulos_documentos')
        .insert({
          titulo_id: nuevoTituloId,
          storage_key: filePath,
          sha256: documentoHash,
          version: 1,
          firmado: false,
        });
      if (docErr) {
        console.warn('No se pudo registrar metadatos del documento en BD:', docErr);
      }
    } catch (e) {
      console.warn('Excepción registrando metadatos del documento en BD:', e);
    }

    // --- PASO 3: PROCESO CRIPTOGRÁFICO (PRÓXIMAMENTE) ---
    // 3a. Firmar el PDF con e.firma
    // 3b. Hashear el PDF firmado
    // 3c. Subir a IPFS
    // 3d. Transacción en Blockchain

    // Por ahora, devolvemos valores de ejemplo para las pruebas criptográficas.
    return {
      tituloId: nuevoTituloId,
      documentoHash,
      ipfsCid: filePath, // placeholder hasta integrar IPFS
      txHashEthereum: 'tx_de_ejemplo_pendiente',
      pdfSignedUrl,
    };
  }
}
