export const APP_CONSTANTS = {
  APP_NAME: 'Enterprise RAG Assistant',
  APP_VERSION: '1.0.0',
  API_PREFIX: '/api',
} as const;

export const DOCUMENT_CONSTANTS = {
  MAX_FILENAME_LENGTH: 255,
  SUPPORTED_EXTENSIONS: ['.pdf', '.docx', '.txt', '.csv', '.md', '.markdown'],
  MIME_TYPES: {
    PDF: 'application/pdf',
    DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    TXT: 'text/plain',
    CSV: 'text/csv',
    MD: 'text/markdown',
  },
} as const;

export const CHAT_CONSTANTS = {
  MAX_HISTORY_LENGTH: 20,
  MAX_MESSAGE_LENGTH: 10000,
  SESSION_TTL_MS: 24 * 60 * 60 * 1000, // 24 hours
  STREAM_HEARTBEAT_MS: 30000,
} as const;

export const EMBEDDING_CONSTANTS = {
  MODEL: 'BAAI/bge-small-en-v1.5',
  DIMENSION: 384,
  BATCH_SIZE: 32,
  MAX_RETRIES: 3,
  RETRY_DELAY_MS: 1000,
  HF_API_URL: 'https://api-inference.huggingface.co/pipeline/feature-extraction',
} as const;

export const PINECONE_CONSTANTS = {
  SCORE_THRESHOLD: 0.5,
  DEFAULT_TOP_K: 5,
  MAX_TOP_K: 20,
  METADATA_FIELDS: [
    'documentId',
    'chunkId',
    'filename',
    'source',
    'mimeType',
    'pageNumber',
    'chunkIndex',
    'createdAt',
    'updatedAt',
    'namespace',
    'text',
  ],
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
} as const;

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  PINECONE_ERROR: 'PINECONE_ERROR',
  GROQ_ERROR: 'GROQ_ERROR',
  EMBEDDING_ERROR: 'EMBEDDING_ERROR',
  UPLOAD_ERROR: 'UPLOAD_ERROR',
  PARSER_ERROR: 'PARSER_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  RATE_LIMIT_ERROR: 'RATE_LIMIT_ERROR',
} as const;
