import { Pinecone } from '@pinecone-database/pinecone';
import { appConfig } from '../../config/app.config';
import { PineconeError } from '../../errors';
import {
  IDocumentMetadata,
  IIndexStats,
  IVectorMatch,
  IVectorStoreService,
} from '../../interfaces';
import logger from '../../logger';

/**
 * Pinecone vector store service.
 * Handles all interactions with the Pinecone vector database.
 */
export class PineconeService implements IVectorStoreService {
  private readonly client: Pinecone;
  private readonly indexName: string;

  constructor() {
    this.client = new Pinecone({ apiKey: appConfig.pinecone.apiKey });
    this.indexName = appConfig.pinecone.index;
  }

  /**
   * Upsert embedding vectors with metadata into Pinecone.
   */
  async upsertVectors(
    vectors: Array<{ id: string; values: number[]; metadata: IDocumentMetadata }>,
    namespace: string,
  ): Promise<void> {
    if (vectors.length === 0) return;

    try {
      const index = this.client.index(this.indexName).namespace(namespace);

      // Pinecone recommends batches of 100
      const BATCH_SIZE = 100;
      const batches: (typeof vectors)[] = [];
      for (let i = 0; i < vectors.length; i += BATCH_SIZE) {
        batches.push(vectors.slice(i, i + BATCH_SIZE));
      }

      logger.debug(`Upserting ${vectors.length} vectors in ${batches.length} batches`);

      for (const batch of batches) {
        await index.upsert(
          batch.map((v) => ({
            id: v.id,
            values: v.values,
            metadata: v.metadata as unknown as Record<string, string | number | boolean>,
          })),
        );
      }

      logger.info(`Successfully upserted ${vectors.length} vectors to namespace '${namespace}'`);
    } catch (error) {
      logger.error('Pinecone upsert error', { error });
      throw new PineconeError(error instanceof Error ? error.message : 'Upsert failed', error);
    }
  }

  /**
   * Perform similarity search and return top-k matches.
   */
  async similaritySearch(
    queryVector: number[],
    topK: number,
    namespace: string,
    filter?: Record<string, unknown>,
  ): Promise<IVectorMatch[]> {
    try {
      const index = this.client.index(this.indexName).namespace(namespace);

      const queryOptions: Parameters<typeof index.query>[0] = {
        vector: queryVector,
        topK,
        includeMetadata: true,
        includeValues: false,
      };

      if (filter && Object.keys(filter).length > 0) {
        queryOptions.filter = filter as Record<string, string | number | boolean | object>;
      }

      const response = await index.query(queryOptions);

      return (response.matches ?? [])
        .filter((match) => match.metadata !== undefined)
        .map((match) => ({
          id: match.id,
          score: match.score ?? 0,
          metadata: match.metadata as unknown as IDocumentMetadata,
        }));
    } catch (error) {
      logger.error('Pinecone similarity search error', { error });
      throw new PineconeError(
        error instanceof Error ? error.message : 'Similarity search failed',
        error,
      );
    }
  }

  /**
   * Delete all vectors belonging to a specific document.
   */
  async deleteVectorsByDocumentId(documentId: string, namespace: string): Promise<void> {
    try {
      const index = this.client.index(this.indexName).namespace(namespace);

      // Query vectors with this documentId to get their IDs
      const queryResponse = await index.listPaginated({ prefix: `${documentId}_` });
      const vectorIds = (queryResponse.vectors ?? []).map((v) => v.id).filter(Boolean) as string[];

      if (vectorIds.length > 0) {
        // Delete in batches of 1000 (Pinecone limit)
        const BATCH_SIZE = 1000;
        for (let i = 0; i < vectorIds.length; i += BATCH_SIZE) {
          await index.deleteMany(vectorIds.slice(i, i + BATCH_SIZE));
        }
        logger.info(`Deleted ${vectorIds.length} vectors for document '${documentId}'`);
      } else {
        // Fallback: delete by metadata filter if list doesn't work
        await index.deleteMany({ documentId } as unknown as string[]);
        logger.info(`Deleted vectors for document '${documentId}' via filter`);
      }
    } catch (error) {
      logger.error('Pinecone delete error', { error });
      throw new PineconeError(
        error instanceof Error ? error.message : 'Delete vectors failed',
        error,
      );
    }
  }

  /**
   * Delete an entire namespace.
   */
  async deleteNamespace(namespace: string): Promise<void> {
    try {
      const index = this.client.index(this.indexName).namespace(namespace);
      await index.deleteAll();
      logger.info(`Deleted namespace '${namespace}'`);
    } catch (error) {
      logger.error('Pinecone delete namespace error', { error });
      throw new PineconeError(
        error instanceof Error ? error.message : 'Delete namespace failed',
        error,
      );
    }
  }

  /**
   * Get index statistics.
   */
  async describeIndexStats(): Promise<IIndexStats> {
    try {
      const index = this.client.index(this.indexName);
      const stats = await index.describeIndexStats();
      return {
        totalVectorCount: stats.totalRecordCount ?? 0,
        namespaces: Object.fromEntries(
          Object.entries(stats.namespaces ?? {}).map(([key, val]) => [
            key,
            { vectorCount: val.recordCount ?? 0 },
          ]),
        ),
        dimension: stats.dimension ?? 384,
      };
    } catch (error) {
      logger.error('Pinecone describe stats error', { error });
      throw new PineconeError(
        error instanceof Error ? error.message : 'Describe stats failed',
        error,
      );
    }
  }
}
