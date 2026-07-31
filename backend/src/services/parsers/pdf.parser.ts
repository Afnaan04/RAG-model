import fs from 'fs';
import pdfParse from 'pdf-parse';
import { IParsedDocument } from '../../interfaces';
import { ParserError } from '../../errors';
import logger from '../../logger';

/**
 * Parse PDF files — extracts all text content with page metadata.
 */
export async function parsePdf(filePath: string, filename: string): Promise<IParsedDocument> {
  try {
    logger.debug(`Parsing PDF: ${filename}`);
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(buffer);

    return {
      text: data.text.trim(),
      metadata: {
        filename,
        mimeType: 'application/pdf',
        pageCount: data.numpages,
        source: filePath,
      },
    };
  } catch (error) {
    logger.error(`PDF parse error: ${filename}`, { error });
    throw new ParserError(`Failed to parse PDF '${filename}': ${(error as Error).message}`);
  }
}
