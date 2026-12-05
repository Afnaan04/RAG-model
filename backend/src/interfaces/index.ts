// ============================================================
// Document Interfaces
// ============================================================

export interface IDocument {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  namespace: string;
  chunkCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDocumentChunk {
  id: string;
  documentId: string;
  chunkId: string;
  filename: string;
  source: string;
  mimeType: string;
  pageNumber: number;
  chunkIndex: number;
  text: string;
  namespace: string;
  createdAt: string;
  updatedAt: string;
}

export interface IDocumentMetadata {
  documentId: string;
  chunkId: string;
  filename: string;
  source: string;
  mimeType: string;
  pageNumber: number;
  chunkIndex: number;
  uploadedAt: string;
  createdAt: string;
  updatedAt: string;
  namespace: string;
  text: string;
}

export interface IParsedDocument {
  text: string;
  metadata: {
    filename: string;
    mimeType: string;
    pageCount?: number;
    source: string;
  };
}

// ============================================================
// Chat Interfaces
// ============================================================

export interface IChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  documentScopeKey?: string;
}

export interface IChatSession {
  sessionId: string;
  messages: IChatMessage[];
  documentIds?: string[];
  createdAt: Date;
  updatedAt: Date;
  namespace: string;
}

export interface IChatRequest {
  message: string;
  sessionId: string;
  namespace?: string;
  documentId?: string;
  documentIds?: string[];
}

export interface ISourceCitation {
  filename: string;
  score: number;
  page: number;
  documentId: string;
  chunkIndex: number;
  text?: string;
}

export interface ITimings {
  embedding: number;
  retrieval: number;
  generation: number;
  total: number;
}

export interface IChatResponse {
  answer: string;
  sources: ISourceCitation[];
  sessionId: string;
  timings: ITimings;
}

// ============================================================
// Embedding Interfaces
// ============================================================

export interface IEmbeddingService {
  embedText(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

// ============================================================
// Vector Store Interfaces
// ============================================================

export interface IVectorMatch {
  id: string;
  score: number;
  metadata: IDocumentMetadata;
}

export interface IVectorStoreService {
  upsertVectors(
    vectors: Array<{ id: string; values: number[]; metadata: IDocumentMetadata }>,
    namespace: string,
  ): Promise<void>;
  similaritySearch(
    queryVector: number[],
    topK: number,
    namespace: string,
    filter?: Record<string, unknown>,
  ): Promise<IVectorMatch[]>;
  deleteVectorsByDocumentId(documentId: string, namespace: string): Promise<void>;
  deleteNamespace(namespace: string): Promise<void>;
  describeIndexStats(): Promise<IIndexStats>;
}

export interface IIndexStats {
  totalVectorCount: number;
  namespaces: Record<string, { vectorCount: number }>;
  dimension: number;
}

// ============================================================
// LLM Interfaces
// ============================================================

export interface ILLMService {
  generate(prompt: string, systemPrompt?: string): Promise<string>;
  streamGenerate(
    prompt: string,
    systemPrompt?: string,
    onChunk?: (chunk: string) => void,
  ): Promise<string>;
}

// ============================================================
// Settings Interfaces
// ============================================================

export interface ISettings {
  topK: number;
  temperature: number;
  chunkSize: number;
  chunkOverlap: number;
  model: string;
  namespace: string;
}

// ============================================================
// API Response Interface
// ============================================================

export interface IApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

// ============================================================
// Statistics Interface
// ============================================================

export interface IStatistics {
  totalDocuments: number;
  totalChunks: number;
  namespaces: string[];
  namespaceStats: Record<string, { vectorCount: number }>;
  averageChunksPerDocument: number;
  lastUpdated: Date;
}
