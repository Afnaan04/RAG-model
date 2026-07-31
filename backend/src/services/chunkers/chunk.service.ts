import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { appConfig } from '../../config/app.config';
import logger from '../../logger';

interface ChunkResult {
  text: string;
  index: number;
}

/**
 * Chunking service using LangChain's RecursiveCharacterTextSplitter.
 * Chunk size and overlap are fully configurable.
 */
export class ChunkService {
  private splitter: RecursiveCharacterTextSplitter;

  constructor(chunkSize?: number, chunkOverlap?: number) {
    this.splitter = new RecursiveCharacterTextSplitter({
      chunkSize: chunkSize ?? appConfig.chunker.chunkSize,
      chunkOverlap: chunkOverlap ?? appConfig.chunker.chunkOverlap,
      separators: ['\n\n', '\n', '. ', ' ', ''],
    });
  }

  /**
   * Split a text string into chunks.
   */
  async splitText(text: string): Promise<ChunkResult[]> {
    if (!text || text.trim().length === 0) return [];

    const cleanedText = this.cleanText(text);
    const chunks = await this.splitter.splitText(cleanedText);

    logger.debug(`Split text into ${chunks.length} chunks`);

    return chunks.map((chunk, index) => ({ text: chunk, index }));
  }

  /**
   * Update splitter settings dynamically (e.g., from settings API).
   */
  updateSettings(chunkSize: number, chunkOverlap: number): void {
    this.splitter = new RecursiveCharacterTextSplitter({
      chunkSize,
      chunkOverlap,
      separators: ['\n\n', '\n', '. ', ' ', ''],
    });
  }

  /**
   * Clean text — normalize whitespace, remove null bytes.
   */
  private cleanText(text: string): string {
    return text
      .replace(/\0/g, '') // null bytes
      .replace(/\r\n/g, '\n') // normalize line endings
      .replace(/\r/g, '\n')
      .replace(/[ \t]+/g, ' ') // collapse horizontal whitespace
      .replace(/\n{3,}/g, '\n\n') // max 2 consecutive newlines
      .trim();
  }
}
