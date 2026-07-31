import { ISettings } from '../interfaces';
import { appConfig } from '../config/app.config';

/**
 * In-memory settings repository.
 * Stores runtime-configurable RAG settings.
 */
export class SettingsRepository {
  private settings: ISettings;

  constructor() {
    this.settings = {
      topK: appConfig.retrieval.topK,
      temperature: appConfig.groq.temperature,
      chunkSize: appConfig.chunker.chunkSize,
      chunkOverlap: appConfig.chunker.chunkOverlap,
      model: appConfig.groq.model,
      namespace: appConfig.pinecone.namespace,
    };
  }

  get(): ISettings {
    return { ...this.settings };
  }

  update(updates: Partial<ISettings>): ISettings {
    this.settings = { ...this.settings, ...updates };
    return this.get();
  }
}

// Singleton instance
export const settingsRepository = new SettingsRepository();
