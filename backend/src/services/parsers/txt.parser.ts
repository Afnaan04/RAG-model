import fs from 'fs';
import { IParsedDocument } from '../../interfaces';
import { ParserError } from '../../errors';
import logger from '../../logger';

/**
 * Parse plain text files — reads as UTF-8.
 */
export function parseTxt(filePath: string, filename: string): IParsedDocument {
  try {
    logger.debug(`Parsing TXT: ${filename}`);
    const text = fs.readFileSync(filePath, 'utf-8');
    return {
      text: text.trim(),
      metadata: {
        filename,
        mimeType: 'text/plain',
        source: filePath,
      },
    };
  } catch (error) {
    logger.error(`TXT parse error: ${filename}`, { error });
    throw new ParserError(`Failed to parse TXT '${filename}': ${(error as Error).message}`);
  }
}

/**
 * Parse Markdown files — treated as plain text (Markdown preserved for readability).
 */
export function parseMarkdown(filePath: string, filename: string): IParsedDocument {
  try {
    logger.debug(`Parsing Markdown: ${filename}`);
    const text = fs.readFileSync(filePath, 'utf-8');
    return {
      text: text.trim(),
      metadata: {
        filename,
        mimeType: 'text/markdown',
        source: filePath,
      },
    };
  } catch (error) {
    logger.error(`Markdown parse error: ${filename}`, { error });
    throw new ParserError(`Failed to parse Markdown '${filename}': ${(error as Error).message}`);
  }
}
