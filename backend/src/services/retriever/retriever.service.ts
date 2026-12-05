import { EmbeddingService } from '../embeddings/embedding.service';
import { PineconeService } from '../vectorstore/pinecone.service';
import { IVectorMatch } from '../../interfaces';
import logger from '../../logger';
import { appConfig } from '../../config/app.config';

export interface RetrievedChunk {
  documentId: string;
  filename: string;
  text: string;
  score: number;
  page: number;
  chunkIndex: number;
}

/**
 * Retriever service — embeds a query and finds the most relevant chunks in Pinecone.
 * Supports strict documentId filtering so queries only retrieve from selected documents.
 */
export class RetrieverService {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly pineconeService: PineconeService,
  ) {}

  /**
   * Run similarity search and return enriched chunk results scoped by optional documentIds.
   */
  async retrieve(
    query: string,
    namespace: string,
    topK?: number,
    documentIds?: string[],
    filter?: Record<string, unknown>,
  ): Promise<RetrievedChunk[]> {
    const k = topK ?? appConfig.retrieval.topK;
    const normalizedDocIds = [
      ...new Set((documentIds ?? []).map((id) => id.trim()).filter(Boolean)),
    ];

    const effectiveFilter: Record<string, unknown> | undefined =
      normalizedDocIds.length === 1
        ? { ...(filter ?? {}), documentId: { $eq: normalizedDocIds[0] } }
        : normalizedDocIds.length > 1
          ? { ...(filter ?? {}), documentId: { $in: normalizedDocIds } }
          : filter;

    logger.debug(`Retrieving top-${k} chunks in namespace '${namespace}'`, {
      documentIds: normalizedDocIds,
      hasMetadataFilter: Boolean(effectiveFilter),
    });

    const queryEmbedding = await this.embeddingService.embedText(query);
    const matches = await this.pineconeService.similaritySearch(
      queryEmbedding,
      k,
      namespace,
      effectiveFilter,
    );

    const formatted = this.formatMatches(matches);
    const scoped =
      normalizedDocIds.length > 0
        ? formatted.filter((chunk) => normalizedDocIds.includes(chunk.documentId))
        : formatted;

    logger.debug(`Retrieved ${scoped.length} chunk(s)`, {
      documents: [...new Set(scoped.map((c) => `${c.filename} (${c.documentId})`))],
    });

    return scoped;
  }

  private formatMatches(matches: IVectorMatch[]): RetrievedChunk[] {
    return matches.map((match) => ({
      documentId: match.metadata.documentId,
      filename: match.metadata.filename,
      text: match.metadata.text,
      score: match.score,
      page: match.metadata.pageNumber,
      chunkIndex: match.metadata.chunkIndex,
    }));
  }
}
