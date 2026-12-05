import { Pinecone } from '@pinecone-database/pinecone';
import { appConfig } from '../../config/app.config';
import { PineconeError } from '../../errors';
import {
  IDocument,
  IDocumentMetadata,
  IIndexStats,
  IVectorMatch,
  IVectorStoreService,
} from '../../interfaces';
import logger from '../../logger';
import { chunkArray } from '../../utils/helpers';
import {
  extractErrorDetails,
  formatPineconeErrorMessage,
  getPineconeClient,
  withPineconeRetry,
} from './pinecone.client';

/**
 * Pinecone vector store service.
 * Handles all interactions with the Pinecone vector database.
 */
export class PineconeService implements IVectorStoreService {
  private readonly client: Pinecone;
  private readonly indexName: string;
  private resolvedHost: string | undefined;
  private verifiedIndexDimension = false;

  constructor() {
    this.client = getPineconeClient();
    this.indexName = appConfig.pinecone.index;
    this.resolvedHost = appConfig.pinecone.indexHost;
  }

  /**
   * Ensure index exists, is ready, matches expected embedding dimension, and cache its host.
   */
  async ensureIndexReady(): Promise<string> {
    if (this.resolvedHost && this.verifiedIndexDimension) {
      return this.resolvedHost;
    }

    try {
      const description = await withPineconeRetry(
        () => this.client.describeIndex(this.indexName),
        `Pinecone describeIndex '${this.indexName}'`,
      );

      if (description.dimension !== appConfig.embedding.dimension) {
        throw new PineconeError(
          `Index '${this.indexName}' has dimension ${description.dimension}, which does not match embedding model '${appConfig.embedding.model}' dimension ${appConfig.embedding.dimension}.`,
        );
      }

      if (description.status && !description.status.ready) {
        throw new PineconeError(
          `Pinecone index '${this.indexName}' is not ready yet (state: ${description.status.state ?? 'unknown'}).`,
        );
      }

      if (!this.resolvedHost && description.host) {
        this.resolvedHost = description.host;
      }

      if (!this.resolvedHost) {
        throw new PineconeError(`Could not resolve host URL for Pinecone index '${this.indexName}'.`);
      }

      this.verifiedIndexDimension = true;
      return this.resolvedHost;
    } catch (error) {
      if (error instanceof PineconeError) throw error;
      logger.error('Pinecone index verification error', extractErrorDetails(error));
      throw new PineconeError(
        formatPineconeErrorMessage(error, 'Index verification failed', this.indexName),
        extractErrorDetails(error),
      );
    }
  }

  private async getNamespacedIndex(namespace: string) {
    const host = await this.ensureIndexReady();
    return this.client.index(this.indexName, host).namespace(namespace);
  }

  /**
   * Upsert embedding vectors with metadata into Pinecone.
   */
  async upsertVectors(
    vectors: Array<{ id: string; values: number[]; metadata: IDocumentMetadata }>,
    namespace: string,
  ): Promise<void> {
    if (vectors.length === 0) return;

    for (const vec of vectors) {
      if (!vec.id) {
        throw new PineconeError('Vector record is missing a unique ID');
      }
      if (
        !Array.isArray(vec.values) ||
        vec.values.length !== appConfig.embedding.dimension ||
        !vec.values.every((n) => typeof n === 'number' && Number.isFinite(n))
      ) {
        throw new PineconeError(
          `Vector '${vec.id}' has invalid embedding dimension: expected ${appConfig.embedding.dimension}, got ${Array.isArray(vec.values) ? vec.values.length : 0}`,
        );
      }
      if (!vec.metadata?.documentId || !vec.metadata?.filename) {
        throw new PineconeError(`Vector '${vec.id}' is missing required document metadata`);
      }
    }

    try {
      const index = await this.getNamespacedIndex(namespace);

      // Smaller batches reduce request payload size and prevent upload timeouts on slower links
      const BATCH_SIZE = 40;
      const batches = chunkArray(vectors, BATCH_SIZE);

      logger.debug(`Upserting ${vectors.length} vectors in ${batches.length} batch(es)`);

      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        if (!batch || batch.length === 0) continue;

        await withPineconeRetry(
          () =>
            index.upsert(
              batch.map((v) => ({
                id: v.id,
                values: v.values,
                metadata: v.metadata as unknown as Record<string, string | number | boolean>,
              })),
            ),
          `Pinecone upsert batch ${i + 1}/${batches.length}`,
        );
      }

      logger.info(`Successfully upserted ${vectors.length} vectors to namespace '${namespace}'`);
    } catch (error) {
      if (error instanceof PineconeError) throw error;
      logger.error('Pinecone upsert error', extractErrorDetails(error));
      throw new PineconeError(
        formatPineconeErrorMessage(error, 'Upsert failed', this.indexName),
        extractErrorDetails(error),
      );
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
    if (
      !Array.isArray(queryVector) ||
      queryVector.length !== appConfig.embedding.dimension
    ) {
      throw new PineconeError(
        `Query vector dimension mismatch: expected ${appConfig.embedding.dimension}, got ${Array.isArray(queryVector) ? queryVector.length : 0}`,
      );
    }

    try {
      const index = await this.getNamespacedIndex(namespace);

      const queryOptions: Parameters<typeof index.query>[0] = {
        vector: queryVector,
        topK,
        includeMetadata: true,
        includeValues: false,
      };

      if (filter && Object.keys(filter).length > 0) {
        queryOptions.filter = filter as Record<string, string | number | boolean | object>;
      }

      const response = await withPineconeRetry(
        () => index.query(queryOptions),
        `Pinecone similaritySearch (namespace='${namespace}')`,
      );

      let matches = (response.matches ?? [])
        .filter((match) => match.metadata !== undefined)
        .map((match) => ({
          id: match.id,
          score: match.score ?? 0,
          metadata: match.metadata as unknown as IDocumentMetadata,
        }));

      // Defense-in-depth post-filter when documentId metadata filter is supplied
      const docFilter = filter?.documentId as
        | string
        | { $eq?: string; $in?: string[] }
        | undefined;
      if (docFilter) {
        const allowedIds = new Set<string>(
          typeof docFilter === 'string'
            ? [docFilter]
            : docFilter.$eq
              ? [docFilter.$eq]
              : Array.isArray(docFilter.$in)
                ? docFilter.$in
                : [],
        );
        if (allowedIds.size > 0) {
          matches = matches.filter((m) => allowedIds.has(m.metadata.documentId));
        }
      }

      return matches;
    } catch (error) {
      if (error instanceof PineconeError) throw error;
      logger.error('Pinecone similarity search error', extractErrorDetails(error));
      throw new PineconeError(
        formatPineconeErrorMessage(error, 'Similarity search failed', this.indexName),
        extractErrorDetails(error),
      );
    }
  }

  /**
   * Delete all vectors belonging to a specific document.
   */
  async deleteVectorsByDocumentId(documentId: string, namespace: string): Promise<void> {
    try {
      const index = await this.getNamespacedIndex(namespace);

      const vectorIds: string[] = [];
      let paginationToken: string | undefined;

      do {
        const page = await withPineconeRetry(
          () =>
            index.listPaginated({
              prefix: `${documentId}_`,
              ...(paginationToken ? { paginationToken } : {}),
            }),
          `Pinecone listPaginated '${documentId}'`,
        );

        const pageIds = (page.vectors ?? []).map((v) => v.id).filter(Boolean) as string[];
        vectorIds.push(...pageIds);
        paginationToken = page.pagination?.next;
      } while (paginationToken);

      if (vectorIds.length > 0) {
        // Delete in batches of 1000 (Pinecone limit)
        const batches = chunkArray(vectorIds, 1000);
        for (const batch of batches) {
          await withPineconeRetry(
            () => index.deleteMany(batch),
            `Pinecone deleteMany (${batch.length} vectors)`,
          );
        }
        logger.info(`Deleted ${vectorIds.length} vectors for document '${documentId}'`);
      } else {
        logger.info(`No vectors found in Pinecone for document '${documentId}'`);
      }
    } catch (error) {
      if (error instanceof PineconeError) throw error;
      logger.error('Pinecone delete error', extractErrorDetails(error));
      throw new PineconeError(
        formatPineconeErrorMessage(error, 'Delete vectors failed', this.indexName),
        extractErrorDetails(error),
      );
    }
  }

  /**
   * Delete an entire namespace.
   */
  async deleteNamespace(namespace: string): Promise<void> {
    try {
      const index = await this.getNamespacedIndex(namespace);
      await withPineconeRetry(
        () => index.deleteAll(),
        `Pinecone deleteNamespace '${namespace}'`,
      );
      logger.info(`Deleted namespace '${namespace}'`);
    } catch (error) {
      if (error instanceof PineconeError) throw error;
      logger.error('Pinecone delete namespace error', extractErrorDetails(error));
      throw new PineconeError(
        formatPineconeErrorMessage(error, 'Delete namespace failed', this.indexName),
        extractErrorDetails(error),
      );
    }
  }

  /**
   * Discover unique document metadata records currently stored in a Pinecone namespace.
   */
  async listNamespaceDocuments(namespace: string): Promise<IDocument[]> {
    try {
      const index = await this.getNamespacedIndex(namespace);
      const vectorIds: string[] = [];
      let paginationToken: string | undefined;

      do {
        const page = await withPineconeRetry(
          () =>
            index.listPaginated({
              limit: 100,
              ...(paginationToken ? { paginationToken } : {}),
            }),
          `Pinecone listNamespaceDocuments '${namespace}'`,
        );

        const ids = (page.vectors ?? []).map((v) => v.id).filter(Boolean) as string[];
        vectorIds.push(...ids);
        paginationToken = page.pagination?.next;
      } while (paginationToken);

      if (vectorIds.length === 0) return [];

      const docMap = new Map<string, IDocument>();
      const batches = chunkArray(vectorIds, 100);

      for (const batch of batches) {
        const fetched = await withPineconeRetry(
          () => index.fetch(batch),
          `Pinecone fetch metadata batch (${batch.length})`,
        );

        for (const record of Object.values(fetched.records ?? {})) {
          const meta = record?.metadata as Partial<IDocumentMetadata> | undefined;
          if (!meta?.documentId || !meta.filename) continue;

          const existing = docMap.get(meta.documentId);
          if (existing) {
            existing.chunkCount += 1;
          } else {
            const created = meta.uploadedAt || meta.createdAt || new Date().toISOString();
            const updated = meta.updatedAt || created;
            docMap.set(meta.documentId, {
              id: meta.documentId,
              filename: meta.filename,
              originalName: meta.filename,
              mimeType: meta.mimeType || 'application/octet-stream',
              size: 0,
              path: meta.source || '',
              namespace: meta.namespace || namespace,
              chunkCount: 1,
              createdAt: new Date(created),
              updatedAt: new Date(updated),
            });
          }
        }
      }

      return Array.from(docMap.values());
    } catch (error) {
      logger.warn(`Could not hydrate documents from Pinecone namespace '${namespace}'`, extractErrorDetails(error));
      return [];
    }
  }

  /**
   * Get index statistics.
   */
  async describeIndexStats(): Promise<IIndexStats> {
    try {
      const host = await this.ensureIndexReady();
      const index = this.client.index(this.indexName, host);
      const stats = await withPineconeRetry(
        () => index.describeIndexStats(),
        `Pinecone describeIndexStats '${this.indexName}'`,
      );

      return {
        totalVectorCount: stats.totalRecordCount ?? 0,
        namespaces: Object.fromEntries(
          Object.entries(stats.namespaces ?? {}).map(([key, val]) => [
            key,
            { vectorCount: val.recordCount ?? 0 },
          ]),
        ),
        dimension: stats.dimension ?? appConfig.embedding.dimension,
      };
    } catch (error) {
      if (error instanceof PineconeError) throw error;
      logger.error('Pinecone describe stats error', extractErrorDetails(error));
      throw new PineconeError(
        formatPineconeErrorMessage(error, 'Describe stats failed', this.indexName),
        extractErrorDetails(error),
      );
    }
  }
}
