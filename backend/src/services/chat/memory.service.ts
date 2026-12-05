import { IChatMessage, IChatSession } from '../../interfaces';
import { CHAT_CONSTANTS } from '../../constants';
import logger from '../../logger';

/**
 * In-memory session memory store.
 * Each session holds conversation history and metadata.
 * Automatically expires sessions after TTL.
 */
export class MemoryService {
  private readonly sessions = new Map<string, IChatSession>();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Periodically clean up expired sessions
    this.cleanupInterval = setInterval(
      () => this.cleanupExpiredSessions(),
      60 * 60 * 1000, // every hour
    );
  }

  /**
   * Get or create a session.
   */
  getOrCreateSession(
    sessionId: string,
    namespace = 'default',
    documentIds?: string[],
  ): IChatSession {
    if (!this.sessions.has(sessionId)) {
      const session: IChatSession = {
        sessionId,
        messages: [],
        ...(documentIds ? { documentIds: [...documentIds] } : {}),
        createdAt: new Date(),
        updatedAt: new Date(),
        namespace,
      };
      this.sessions.set(sessionId, session);
      logger.debug(`Created new session: ${sessionId}`);
    } else if (documentIds !== undefined) {
      const session = this.sessions.get(sessionId)!;
      session.documentIds = [...documentIds];
      session.namespace = namespace;
      session.updatedAt = new Date();
    }
    return this.sessions.get(sessionId)!;
  }

  /**
   * Update document associations for a session.
   */
  setDocumentIds(sessionId: string, documentIds: string[]): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.documentIds = [...documentIds];
      session.updatedAt = new Date();
    }
  }

  /**
   * Add a message to a session's history.
   */
  addMessage(sessionId: string, message: IChatMessage): void {
    const session = this.getOrCreateSession(sessionId);
    session.messages.push(message);
    session.updatedAt = new Date();

    // Enforce memory window — keep last N messages
    if (session.messages.length > CHAT_CONSTANTS.MAX_HISTORY_LENGTH) {
      session.messages = session.messages.slice(-CHAT_CONSTANTS.MAX_HISTORY_LENGTH);
    }
  }

  /**
   * Get conversation history for a session.
   */
  getHistory(sessionId: string): IChatMessage[] {
    return this.sessions.get(sessionId)?.messages ?? [];
  }

  /**
   * Get all sessions (summary).
   */
  getAllSessions(): IChatSession[] {
    return Array.from(this.sessions.values()).sort(
      (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
    );
  }

  /**
   * Clear messages for a session.
   */
  clearSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.messages = [];
      session.updatedAt = new Date();
    }
  }

  /**
   * Delete a session entirely.
   */
  deleteSession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  /**
   * Check if a session exists.
   */
  sessionExists(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  /**
   * Get session metadata without full history.
   */
  getSessionMetadata(sessionId: string): Omit<IChatSession, 'messages'> | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { messages, ...meta } = session;
    return meta;
  }

  /**
   * Remove sessions older than TTL.
   */
  private cleanupExpiredSessions(): void {
    const now = Date.now();
    let removed = 0;
    for (const [id, session] of this.sessions.entries()) {
      if (now - session.updatedAt.getTime() > CHAT_CONSTANTS.SESSION_TTL_MS) {
        this.sessions.delete(id);
        removed++;
      }
    }
    if (removed > 0) {
      logger.info(`Cleaned up ${removed} expired sessions`);
    }
  }

  /**
   * Cleanup on shutdown.
   */
  destroy(): void {
    clearInterval(this.cleanupInterval);
  }
}

// Singleton instance
export const memoryService = new MemoryService();
