import { IDocument } from '../interfaces';
import { NotFoundError } from '../errors';
import logger from '../logger';

/**
 * In-memory document repository.
 * Tracks document metadata (not file contents).
 * In production, this could be replaced with a database repository.
 */
export class DocumentRepository {
  private readonly store = new Map<string, IDocument>();

  save(document: IDocument): IDocument {
    this.store.set(document.id, document);
    logger.debug(`Saved document: ${document.id} (${document.filename})`);
    return document;
  }

  findById(id: string): IDocument | null {
    return this.store.get(id) ?? null;
  }

  findByIdOrThrow(id: string): IDocument {
    const doc = this.store.get(id);
    if (!doc) throw new NotFoundError('Document', id);
    return doc;
  }

  findAll(namespace?: string): IDocument[] {
    const docs = Array.from(this.store.values());
    if (namespace) return docs.filter((d) => d.namespace === namespace);
    return docs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  update(id: string, updates: Partial<IDocument>): IDocument {
    const doc = this.findByIdOrThrow(id);
    const updated = { ...doc, ...updates, updatedAt: new Date() };
    this.store.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.store.delete(id);
  }

  count(namespace?: string): number {
    return this.findAll(namespace).length;
  }

  exists(id: string): boolean {
    return this.store.has(id);
  }

  getNamespaces(): string[] {
    return [...new Set(Array.from(this.store.values()).map((d) => d.namespace))];
  }
}

// Singleton instance
export const documentRepository = new DocumentRepository();
