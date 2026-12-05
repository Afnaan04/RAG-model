import { Pinecone } from '@pinecone-database/pinecone';
import { appConfig } from '../../config/app.config';
import { EmbeddingError } from '../../errors';
import logger from '../../logger';
import { IEmbeddingService } from '../../interfaces';
import { chunkArray } from '../../utils/helpers';
import {
  extractErrorDetails,
  formatPineconeErrorMessage,
  getPineconeClient,
  withPineconeRetry,
} from '../vectorstore/pinecone.client';

/**
 * Remote embedding service using Pinecone Inference API.
 * Enforces batch size limits, query/passage input types, retries, and dimension checks.
 */
export class EmbeddingService implements IEmbeddingService {
  private readonly client: Pinecone;

  constructor() {
    logger.info(
      `Initializing Pinecone Inference API embedding service with model: ${appConfig.embedding.model}`,
    );
    this.client = getPineconeClient();
  }

  /**
   * Embed a single query string for semantic search.
   */
  async embedText(text: string): Promise<number[]> {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new EmbeddingError('Cannot generate embedding for empty query text');
    }

    const results = await this.embedWithInputType([trimmed], 'query');
    const vector = results[0];
    if (!vector || vector.length === 0) {
      throw new EmbeddingError('No embedding returned for query text');
    }
    return vector;
  }

  /**
   * Embed multiple document chunks in Pinecone-compatible batches.
   */
  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    return this.embedWithInputType(texts, 'passage');
  }

  private async embedWithInputType(
    texts: string[],
    inputType: 'passage' | 'query',
  ): Promise<number[][]> {
    const normalized = texts.map((t) => t.trim());
    if (normalized.some((t) => t.length === 0)) {
      throw new EmbeddingError('One or more text chunks are empty after trimming');
    }

    const batches = chunkArray(normalized, appConfig.embedding.batchSize);
    const allEmbeddings: number[][] = [];

    try {
      logger.debug(
        `Embedding ${normalized.length} text(s) in ${batches.length} batch(es) via Pinecone API (inputType=${inputType})`,
      );

      for (let batchIdx = 0; batchIdx < batches.length; batchIdx++) {
        const batch = batches[batchIdx];
        if (!batch || batch.length === 0) continue;

        const response = await withPineconeRetry(
          () =>
            this.client.inference.embed(appConfig.embedding.model, batch, {
              inputType,
              truncate: 'END',
            }),
          `Pinecone inference.embed batch ${batchIdx + 1}/${batches.length}`,
        );

        const vectors = response.data.map((item) => item.values ?? []);
        if (vectors.length !== batch.length) {
          throw new EmbeddingError(
            `Expected ${batch.length} embeddings from Pinecone, received ${vectors.length}`,
          );
        }

        for (let i = 0; i < vectors.length; i++) {
          const vec = vectors[i];
          if (
            !Array.isArray(vec) ||
            vec.length !== appConfig.embedding.dimension ||
            !vec.every((n) => typeof n === 'number' && Number.isFinite(n))
          ) {
            throw new EmbeddingError(
              `Invalid embedding vector at index ${i}: expected ${appConfig.embedding.dimension} finite numbers, received length ${Array.isArray(vec) ? vec.length : 0}`,
            );
          }
        }

        allEmbeddings.push(...vectors);
      }

      return allEmbeddings;
    } catch (error) {
      if (error instanceof EmbeddingError) throw error;
      logger.error('Pinecone API batch embedding error', extractErrorDetails(error));
      throw new EmbeddingError(
        formatPineconeErrorMessage(
          error,
          'Remote batch embedding failed',
          appConfig.pinecone.index,
        ),
        extractErrorDetails(error),
      );
    }
  }
}
