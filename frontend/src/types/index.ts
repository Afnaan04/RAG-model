// ── Document ───────────────────────────────────────────────────────────────

export interface Document {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  namespace: string;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UploadResult {
  documents: Document[];
  totalChunks: number;
}

// ── Chat ───────────────────────────────────────────────────────────────────

export interface SourceCitation {
  filename: string;
  score: number;
  page: number;
  documentId: string;
  chunkIndex: number;
  text?: string;
}

export interface Timings {
  embedding: number;
  retrieval: number;
  generation: number;
  total: number;
}

export interface ChatResponse {
  answer: string;
  sources: SourceCitation[];
  sessionId: string;
  timings: Timings;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  sources?: SourceCitation[];
  timings?: Timings;
  isStreaming?: boolean;
}

export interface ChatSession {
  sessionId: string;
  messageCount: number;
  namespace: string;
  documentIds?: string[];
  createdAt: string;
  updatedAt: string;
  lastMessage: string;
}

// ── Settings ───────────────────────────────────────────────────────────────

export interface Settings {
  topK: number;
  temperature: number;
  chunkSize: number;
  chunkOverlap: number;
  model: string;
  namespace: string;
}

// ── Statistics ─────────────────────────────────────────────────────────────

export interface Statistics {
  totalDocuments: number;
  totalChunks: number;
  namespaces: string[];
  namespaceStats: Record<string, { vectorCount: number }>;
  averageChunksPerDocument: number;
  lastUpdated: string;
}

// ── API Response ───────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

// ── UI State ───────────────────────────────────────────────────────────────

export type Theme = "dark" | "light";

export interface UploadProgress {
  filename: string;
  progress: number;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}
