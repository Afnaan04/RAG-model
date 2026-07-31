import fs from 'fs';
import csvParser from 'csv-parser';
import { IParsedDocument } from '../../interfaces';
import { ParserError } from '../../errors';
import logger from '../../logger';

/**
 * Parse CSV files — converts each row to human-readable key: value pairs.
 */
export async function parseCsv(filePath: string, filename: string): Promise<IParsedDocument> {
  return new Promise((resolve, reject) => {
    logger.debug(`Parsing CSV: ${filename}`);
    const rows: Record<string, string>[] = [];

    fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('data', (row: Record<string, string>) => {
        rows.push(row);
      })
      .on('end', () => {
        if (rows.length === 0) {
          resolve({
            text: '',
            metadata: { filename, mimeType: 'text/csv', source: filePath },
          });
          return;
        }

        // Convert rows into readable text blocks
        const textBlocks = rows.map((row, idx) => {
          const pairs = Object.entries(row)
            .map(([key, value]) => `${key}: ${value}`)
            .join(', ');
          return `Row ${idx + 1}: ${pairs}`;
        });

        resolve({
          text: textBlocks.join('\n'),
          metadata: {
            filename,
            mimeType: 'text/csv',
            source: filePath,
          },
        });
      })
      .on('error', (error: Error) => {
        logger.error(`CSV parse error: ${filename}`, { error });
        reject(new ParserError(`Failed to parse CSV '${filename}': ${error.message}`));
      });
  });
}
