import fs from 'fs';
import { IDocument, IStatistics } from '../interfaces';
import { PineconeService } from './vectorstore/pinecone.service';
import { documentRepository } from '../repositories/document.repository';
import logger from '../logger';

/**
 * Document management service — CRUD + statistics.
 */
export class DocumentService {
  constructor(private readonly pineconeService: PineconeService) {}

  /**
   * Get all documents, optionally filtered by namespace.
   */
  listDocuments(namespace?: string): IDocument[] {
    return documentRepository.findAll(namespace);
  }

  /**
   * Get a single document by ID.
   */
  getDocument(id: string): IDocument {
    return documentRepository.findByIdOrThrow(id);
  }

  /**
   * Delete a document: remove from Pinecone and the local metadata store.
   */
  async deleteDocument(id: string): Promise<void> {
    const document = documentRepository.findByIdOrThrow(id);

    logger.info(`Deleting document: ${document.filename}`, { id, namespace: document.namespace });

    // Remove vectors from Pinecone
    await this.pineconeService.deleteVectorsByDocumentId(id, document.namespace);

    // Remove physical file
    this.deletePhysicalFile(document.path);

    // Remove metadata
    documentRepository.delete(id);

    logger.info(`Document deleted: ${document.filename}`);
  }

  /**
   * Compute statistics across all documents and Pinecone index.
   */
  async getStatistics(): Promise<IStatistics> {
    const documents = documentRepository.findAll();
    const totalChunks = documents.reduce((sum, d) => sum + d.chunkCount, 0);

    let namespaceStats: Record<string, { vectorCount: number }> = {};
    try {
      const indexStats = await this.pineconeService.describeIndexStats();
      namespaceStats = indexStats.namespaces;
    } catch (error) {
      logger.warn('Could not fetch Pinecone stats', { error });
    }

    return {
      totalDocuments: documents.length,
      totalChunks,
      namespaces: documentRepository.getNamespaces(),
      namespaceStats,
      averageChunksPerDocument: documents.length > 0 ? totalChunks / documents.length : 0,
      lastUpdated: new Date(),
    };
  }

  private deletePhysicalFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      logger.warn(`Could not delete file: ${filePath}`);
    }
  }
}
