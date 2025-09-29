import { describe, it, expect } from 'vitest';
import { createTituloPDF } from './pdfGenerator';

describe('createTituloPDF', () => {
  it('genera un PDF con contenido', async () => {
    const pdf = await createTituloPDF({
      sociedadNombre: 'Empresa SA de CV',
      sociedadRfc: 'XAXX010101000',
      accionistaNombre: 'Juan Pérez',
      numeroAcciones: 100,
      valorNominal: 10,
      serieNombre: 'A',
      numeroTitulo: 'T-123',
      fechaEmision: '01/09/2024',
    });
    expect(pdf).toBeInstanceOf(Uint8Array);
    expect(pdf.length).toBeGreaterThan(100);
  });
});
