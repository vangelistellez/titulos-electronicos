// src/lib/utils/pdfGenerator.ts
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

// We'll need to define the structure for the title data
export interface TituloData {
  sociedadNombre: string;
  sociedadRfc: string;
  accionistaNombre: string;
  numeroAcciones: number;
  valorNominal: number;
  serieNombre: string;
  numeroTitulo: string; // This could be the UUID
  fechaEmision: string;
}

export async function createTituloPDF(data: TituloData): Promise<Uint8Array> {
  // Create a new PDFDocument
  const pdfDoc = await PDFDocument.create();

  // Add a blank page to the document
  const page = pdfDoc.addPage();
  const { height } = page.getSize();

  // Set up fonts
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // --- Draw the content ---
  page.drawText('TÍTULO ACCIONARIO', {
    x: 50,
    y: height - 70,
    font: helveticaBold,
    size: 24,
    color: rgb(0.1, 0.1, 0.4),
  });

  page.drawText(`Sociedad: ${data.sociedadNombre} (${data.sociedadRfc})`, {
    x: 50,
    y: height - 120,
    font: helvetica,
    size: 12,
  });

  page.drawText(`Accionista: ${data.accionistaNombre}`, {
    x: 50,
    y: height - 140,
    font: helvetica,
    size: 12,
  });
  
  page.drawText(`Este título ampara ${data.numeroAcciones} acciones de la ${data.serieNombre}, con un valor nominal de $${data.valorNominal} cada una.`, {
    x: 50,
    y: height - 180,
    font: helvetica,
    size: 12,
  });

  // --- Serialize the PDFDocument to bytes (a Uint8Array) ---
  const pdfBytes = await pdfDoc.save();

  return pdfBytes;
}
