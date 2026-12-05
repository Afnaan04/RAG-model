import fs from 'fs';
import path from 'path';
import { appConfig } from '../config/app.config';
import { IDocument } from '../interfaces';
import { NotFoundError } from '../errors';
import logger from '../logger';

/**
 * Persistent document metadata repository (in-memory cache backed by JSON file).
 * Tracks document metadata across restarts while keeping unit tests isolated.
 */
export class DocumentRepository {
  private readonly store = new Map<string, IDocument>();
  private readonly storageFilePath: string;
  private readonly persistenceEnabled: boolean;

  constructor() {
    this.persistenceEnabled = !appConfig.server || appConfig.server.nodeEnv !== 'test';
    this.storageFilePath = path.resolve(appConfig.upload?.path ?? './uploads', '.documents.json');
    if (this.persistenceEnabled) {
      this.loadFromDisk();
    }
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storageFilePath)) return;
      const raw = fs.readFileSync(this.storageFilePath, 'utf-8');
      const parsed = JSON.parse(raw) as Array<
        Omit<IDocument, 'createdAt' | 'updatedAt'> & { createdAt: string; updatedAt: string }
      >;
      if (!Array.isArray(parsed)) return;

      for (const item of parsed) {
        if (!item?.id) continue;
        this.store.set(item.id, {
          ...item,
          createdAt: new Date(item.createdAt),
          updatedAt: new Date(item.updatedAt),
        });
      }
      logger.debug(`Loaded ${this.store.size} document(s) from ${this.storageFilePath}`);
    } catch (error) {
      logger.warn('Could not load persisted documents store', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private persistToDisk(): void {
    if (!this.persistenceEnabled) return;
    try {
      const dir = path.dirname(this.storageFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const docs = Array.from(this.store.values());
      fs.writeFileSync(this.storageFilePath, JSON.stringify(docs, null, 2), 'utf-8');
    } catch (error) {
      logger.warn('Could not persist documents store', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  save(document: IDocument): IDocument {
    this.store.set(document.id, document);
    this.persistToDisk();
    logger.debug(`Saved document: ${document.id} (${document.filename})`);
    return document;
  }

  saveManyIfMissing(documents: IDocument[]): number {
    let added = 0;
    for (const doc of documents) {
      if (!this.store.has(doc.id)) {
        this.store.set(doc.id, doc);
        added += 1;
      }
    }
    if (added > 0) {
      this.persistToDisk();
    }
    return added;
  }

  findById(id: string): IDocument | null {
    return this.store.get(id) ?? null;
  }

  findByIdOrThrow(id: string): IDocument {
    const doc = this.store.get(id);
    if (!doc) throw new NotFoundError('Document', id);
    return doc;
  }

  findAllByFilename(filename: string, namespace: string): IDocument[] {
    const normalized = filename.trim().toLowerCase();
    return Array.from(this.store.values()).filter(
      (d) => d.namespace === namespace && d.filename.trim().toLowerCase() === normalized,
    );
  }

  findAll(namespace?: string): IDocument[] {
    const docs = Array.from(this.store.values());
    const filtered = namespace ? docs.filter((d) => d.namespace === namespace) : docs;
    return filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  update(id: string, updates: Partial<IDocument>): IDocument {
    const doc = this.findByIdOrThrow(id);
    const updated = { ...doc, ...updates, updatedAt: new Date() };
    this.store.set(id, updated);
    this.persistToDisk();
    return updated;
  }

  delete(id: string): boolean {
    const deleted = this.store.delete(id);
    if (deleted) {
      this.persistToDisk();
    }
    return deleted;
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
