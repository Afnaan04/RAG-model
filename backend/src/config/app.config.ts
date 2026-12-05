import { env } from './env';

export const appConfig = {
  server: {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    isProduction: env.NODE_ENV === 'production',
    isDevelopment: env.NODE_ENV === 'development',
  },

  groq: {
    apiKey: env.GROQ_API_KEY,
    model: env.GROQ_MODEL,
    temperature: env.TEMPERATURE,
  },

  embedding: {
    model: 'multilingual-e5-large',
    dimension: 1024,
    batchSize: 96,
  },

  pinecone: {
    apiKey: env.PINECONE_API_KEY,
    index: env.PINECONE_INDEX,
    indexHost: env.PINECONE_INDEX_HOST?.trim() || undefined,
    namespace: env.PINECONE_NAMESPACE,
    topK: env.TOP_K,
    timeoutMs: 45_000,
    maxRetries: 3,
  },

  upload: {
    path: env.UPLOAD_PATH,
    maxFileSize: env.MAX_FILE_SIZE,
    allowedMimeTypes: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/csv',
      'text/markdown',
      'application/octet-stream', // for .md files sometimes
    ],
    allowedExtensions: ['.pdf', '.docx', '.txt', '.csv', '.md', '.markdown'],
  },

  chunker: {
    chunkSize: env.CHUNK_SIZE,
    chunkOverlap: env.CHUNK_OVERLAP,
  },

  retrieval: {
    topK: env.TOP_K,
  },

  frontend: {
    url: env.FRONTEND_URL,
  },

  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    uploadMax: 20,
    chatMax: 60,
  },

  logging: {
    level: env.NODE_ENV === 'production' ? 'info' : 'debug',
    dir: './logs',
  },
} as const;

export type AppConfig = typeof appConfig;
