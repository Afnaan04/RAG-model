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
 */
export class RetrieverService {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly pineconeService: PineconeService,
  ) {}

  /**
   * Run similarity search and return enriched chunk results.
   */
  async retrieve(
    query: string,
    namespace: string,
    topK?: number,
    filter?: Record<string, unknown>,
  ): Promise<RetrievedChunk[]> {
    const k = topK ?? appConfig.retrieval.topK;

    logger.debug(`Retrieving top-${k} chunks for query in namespace '${namespace}'`);

    const queryEmbedding = await this.embeddingService.embedText(query);
    const matches = await this.pineconeService.similaritySearch(
      queryEmbedding,
      k,
      namespace,
      filter,
    );

    return this.formatMatches(matches);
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
