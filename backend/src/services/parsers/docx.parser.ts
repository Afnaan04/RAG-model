import fs from 'fs';
import mammoth from 'mammoth';
import { IParsedDocument } from '../../interfaces';
import { ParserError } from '../../errors';
import logger from '../../logger';

/**
 * Parse DOCX files using mammoth — extracts raw text content.
 */
export async function parseDocx(filePath: string, filename: string): Promise<IParsedDocument> {
  try {
    logger.debug(`Parsing DOCX: ${filename}`);
    const buffer = fs.readFileSync(filePath);
    const result = await mammoth.extractRawText({ buffer });

    if (result.messages.length > 0) {
      result.messages.forEach((msg) => logger.debug(`Mammoth warning: ${msg.message}`));
    }

    return {
      text: result.value.trim(),
      metadata: {
        filename,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        source: filePath,
      },
    };
  } catch (error) {
    logger.error(`DOCX parse error: ${filename}`, { error });
    throw new ParserError(`Failed to parse DOCX '${filename}': ${(error as Error).message}`);
  }
}
