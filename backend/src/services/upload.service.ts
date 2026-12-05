import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { appConfig } from '../config/app.config';
import { UploadError } from '../errors';
import { IDocument } from '../interfaces';
import logger from '../logger';
import { parseDocument } from './parsers';
import { ChunkService } from './chunkers/chunk.service';
import { EmbeddingService } from './embeddings/embedding.service';
import { PineconeService } from './vectorstore/pinecone.service';
import { documentRepository } from '../repositories/document.repository';
import { generateId, elapsed } from '../utils/helpers';

/**
 * Orchestrates the full document upload pipeline:
 * Upload → Validate → Parse → Chunk → Embed → Upsert → Store metadata
 */
export class UploadService {
  constructor(
    private readonly chunkService: ChunkService,
    private readonly embeddingService: EmbeddingService,
    private readonly pineconeService: PineconeService,
  ) {}

  /**
   * Process one uploaded file through the complete pipeline.
   */
  async processFile(
    file: Express.Multer.File,
    namespace: string,
  ): Promise<{ document: IDocument; chunkCount: number }> {
    const startTime = Date.now();
    const documentId = generateId();

    logger.info(`Processing document: ${file.originalname}`, { documentId, namespace });

    try {
      // 1. Parse document to text
      const parsed = await parseDocument(file.path, file.originalname);

      if (!parsed.text || parsed.text.trim().length === 0) {
        throw new UploadError(`Document '${file.originalname}' appears to be empty or unreadable`);
      }

      // 2. Split into chunks
      const chunks = await this.chunkService.splitText(parsed.text);

      if (chunks.length === 0) {
        throw new UploadError(`No text chunks generated from '${file.originalname}'`);
      }

      logger.debug(`Generated ${chunks.length} chunks for ${file.originalname}`);

      // 3. Generate embeddings in batch
      const texts = chunks.map((c) => c.text);
      const embeddings = await this.embeddingService.embedBatch(texts);

      if (embeddings.length !== chunks.length) {
        throw new UploadError(
          `Embedding count (${embeddings.length}) does not match chunk count (${chunks.length}) for '${file.originalname}'`,
        );
      }

      // 4. Prepare vectors with metadata and verify dimensions
      const now = new Date().toISOString();
      const vectors = chunks.map((chunk, i) => {
        const values = embeddings[i];
        if (!values || values.length !== appConfig.embedding.dimension) {
          throw new UploadError(
            `Invalid embedding dimension at chunk ${i} for '${file.originalname}': expected ${appConfig.embedding.dimension}, got ${values?.length ?? 0}`,
          );
        }

        return {
          id: `${documentId}_${i}`,
          values,
          metadata: {
            documentId,
            chunkId: uuidv4(),
            filename: file.originalname,
            source: file.path,
            mimeType: file.mimetype,
            pageNumber: 1, // PDF-specific pages would need per-chunk tracking
            chunkIndex: chunk.index,
            uploadedAt: now,
            createdAt: now,
            updatedAt: now,
            namespace,
            text: chunk.text,
          },
        };
      });

      // Check for existing document(s) with the same filename in this namespace before saving new one
      const previousDuplicates = documentRepository.findAllByFilename(file.originalname, namespace);

      // 5. Upsert into Pinecone
      await this.pineconeService.upsertVectors(vectors, namespace);

      // 6. Save document metadata
      const document: IDocument = {
        id: documentId,
        filename: file.originalname,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        path: file.path,
        namespace,
        chunkCount: chunks.length,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      };

      documentRepository.save(document);

      // 7. Remove stale vectors from previous upload(s) of the exact same file in this namespace
      for (const prevDoc of previousDuplicates) {
        if (prevDoc.id === documentId) continue;
        try {
          await this.pineconeService.deleteVectorsByDocumentId(prevDoc.id, namespace);
          if (prevDoc.path && prevDoc.path !== file.path) {
            this.cleanupFile(prevDoc.path);
          }
          documentRepository.delete(prevDoc.id);
          logger.info(`Replaced previous version of '${file.originalname}' (${prevDoc.id}) with ${documentId}`);
        } catch (cleanupErr) {
          logger.warn(`Failed to clean up previous vectors for '${prevDoc.filename}' (${prevDoc.id})`, {
            error: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
          });
        }
      }

      logger.info(`Document processed in ${elapsed(startTime)}ms`, {
        documentId,
        filename: file.originalname,
        chunkCount: chunks.length,
      });

      return { document, chunkCount: chunks.length };
    } catch (error) {
      // Clean up the uploaded file on failure
      this.cleanupFile(file.path);
      throw error;
    }
  }

  /**
   * Process multiple files concurrently (with a concurrency limit).
   */
  async processFiles(
    files: Express.Multer.File[],
    namespace: string,
  ): Promise<Array<{ document: IDocument; chunkCount: number }>> {
    const CONCURRENCY = 3;
    const results: Array<{ document: IDocument; chunkCount: number }> = [];

    for (let i = 0; i < files.length; i += CONCURRENCY) {
      const batch = files.slice(i, i + CONCURRENCY);
      const batchResults = await Promise.all(
        batch.map((file) => this.processFile(file, namespace)),
      );
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Ensure the upload directory exists.
   */
  static ensureUploadDirectory(): void {
    const uploadPath = appConfig.upload.path;
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
      logger.info(`Created upload directory: ${uploadPath}`);
    }
  }

  private cleanupFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      logger.warn(`Failed to clean up file: ${filePath}`);
    }
  }
}
