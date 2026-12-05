import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  // Server
  PORT: z.string().default('3000').transform(Number),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // Groq LLM
  GROQ_API_KEY: z.string().min(1, 'GROQ_API_KEY is required'),
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),


  // Pinecone
  PINECONE_API_KEY: z.string().min(1, 'PINECONE_API_KEY is required'),
  PINECONE_INDEX: z.string().min(1, 'PINECONE_INDEX is required'),
  PINECONE_INDEX_HOST: z.string().optional(),
  PINECONE_NAMESPACE: z.string().default('default'),

  // File Upload
  UPLOAD_PATH: z.string().default('./uploads'),
  MAX_FILE_SIZE: z.string().default('20971520').transform(Number),

  // Frontend
  FRONTEND_URL: z.string().default('http://localhost:5173'),

  // RAG Configuration
  CHUNK_SIZE: z.string().default('1000').transform(Number),
  CHUNK_OVERLAP: z.string().default('200').transform(Number),
  TOP_K: z.string().default('5').transform(Number),
  TEMPERATURE: z.string().default('0.1').transform(Number),
});

function validateEnvironment(): z.infer<typeof envSchema> {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const errors = result.error.errors.map((e) => `  ${e.path.join('.')}: ${e.message}`).join('\n');
    throw new Error(`Environment validation failed:\n${errors}`);
  }
  return result.data;
}

export const env = validateEnvironment();

export type Env = typeof env;
