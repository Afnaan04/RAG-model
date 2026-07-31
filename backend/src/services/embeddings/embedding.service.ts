import { Pinecone } from '@pinecone-database/pinecone';
import { appConfig } from '../../config/app.config';
import { EmbeddingError } from '../../errors';
import logger from '../../logger';
import { IEmbeddingService } from '../../interfaces';

/**
 * Remote embedding service using Pinecone Inference API.
 */
export class EmbeddingService implements IEmbeddingService {
  private readonly client: Pinecone;

  constructor() {
    logger.info(`Initializing Pinecone Inference API embedding service with model: ${appConfig.embedding.model}`);
    
    this.client = new Pinecone({
      apiKey: appConfig.pinecone.apiKey,
    });
  }

  /**
   * Embed a single text string.
   */
  async embedText(text: string): Promise<number[]> {
    const results = await this.embedBatch([text]);
    if (!results || results.length === 0 || !results[0]) {
      throw new EmbeddingError('No embedding returned for text');
    }
    return results[0];
  }

  /**
   * Embed multiple texts.
   */
  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    try {
      logger.debug(`Embedding ${texts.length} texts via Pinecone API`);
      
      const response = await this.client.inference.embed(
        appConfig.embedding.model,
        texts,
        { inputType: 'passage', truncate: 'END' }
      );
      
      const results = response.data.map(item => item.values || []);
      return results as number[][];
    } catch (error) {
      logger.error('Pinecone API batch embedding error', { error });
      throw new EmbeddingError(
        error instanceof Error ? error.message : 'Remote batch embedding failed'
      );
    }
  }
}
