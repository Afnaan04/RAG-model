import { z } from 'zod';

export const chatRequestSchema = z.object({
  message: z
    .string()
    .min(1, 'Message is required')
    .max(10000, 'Message must not exceed 10,000 characters'),
  sessionId: z.string().min(1, 'Session ID is required').max(128),
  namespace: z.string().max(128).optional(),
  documentId: z.string().min(1).max(128).optional(),
  documentIds: z.array(z.string().min(1).max(128)).max(50).optional(),
});

export const uploadRequestSchema = z.object({
  namespace: z.string().max(128).optional(),
});

export const settingsUpdateSchema = z.object({
  topK: z.number().int().min(1).max(20).optional(),
  temperature: z.number().min(0).max(2).optional(),
  chunkSize: z.number().int().min(100).max(8000).optional(),
  chunkOverlap: z.number().int().min(0).max(2000).optional(),
  model: z.string().min(1).max(100).optional(),
  namespace: z.string().min(1).max(128).optional(),
});

export const documentIdSchema = z.object({
  id: z.string().min(1, 'Document ID is required'),
});

export const listDocumentsQuerySchema = z.object({
  namespace: z.string().max(128).optional(),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;
