import path from 'path';
import { IParsedDocument } from '../../interfaces';
import { ParserError } from '../../errors';
import { parsePdf } from './pdf.parser';
import { parseDocx } from './docx.parser';
import { parseTxt, parseMarkdown } from './txt.parser';
import { parseCsv } from './csv.parser';

/**
 * Routes a file to the correct parser based on its extension.
 * Single entry point for document parsing.
 */
export async function parseDocument(filePath: string, filename: string): Promise<IParsedDocument> {
  const ext = path.extname(filename).toLowerCase();

  switch (ext) {
    case '.pdf':
      return parsePdf(filePath, filename);

    case '.docx':
      return parseDocx(filePath, filename);

    case '.txt':
      return parseTxt(filePath, filename);

    case '.md':
    case '.markdown':
      return parseMarkdown(filePath, filename);

    case '.csv':
      return parseCsv(filePath, filename);

    default:
      throw new ParserError(`Unsupported file type: '${ext}'`);
  }
}

export { parsePdf, parseDocx, parseTxt, parseMarkdown, parseCsv };
