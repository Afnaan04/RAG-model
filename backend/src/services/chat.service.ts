import { IChatRequest, IChatResponse, ISourceCitation } from '../interfaces';
import { RetrieverService, RetrievedChunk } from './retriever/retriever.service';
import { GroqService } from './llm/groq.service';
import { memoryService } from './chat/memory.service';
import {
  NO_INFORMATION_RESPONSE,
  RAG_SYSTEM_PROMPT,
  buildRagPrompt,
  buildStandaloneQuestionPrompt,
} from './prompts/prompt.service';
import { appConfig } from '../config/app.config';
import logger from '../logger';
import { elapsed, uniqueBy } from '../utils/helpers';
import { ValidationError } from '../errors';
import { CHAT_CONSTANTS } from '../constants';

/**
 * Core chat service — orchestrates the full RAG pipeline:
 * Question → Resolve Document Scope → Contextualize → Retrieve → Prompt → Generate → Cite
 */
export class ChatService {
  constructor(
    private readonly retrieverService: RetrieverService,
    private readonly groqService: GroqService,
  ) {}

  private resolveRequestedDocumentIds(request: IChatRequest): string[] | undefined {
    if (request.documentIds !== undefined) {
      return [...new Set(request.documentIds.map((id) => id.trim()).filter(Boolean))];
    }
    if (request.documentId !== undefined) {
      const trimmed = request.documentId.trim();
      return trimmed ? [trimmed] : [];
    }
    return undefined;
  }

  private getScopeKey(documentIds: string[]): string {
    return documentIds.length > 0 ? [...documentIds].sort().join(',') : '__all__';
  }

  private buildSources(chunks: RetrievedChunk[]): ISourceCitation[] {
    return uniqueBy(
      chunks.map((c) => ({
        filename: c.filename,
        score: Math.round(c.score * 1000) / 1000,
        page: c.page,
        documentId: c.documentId,
        chunkIndex: c.chunkIndex,
        text: c.text,
      })),
      (s) => `${s.documentId}_${s.chunkIndex}`,
    );
  }

  /**
   * Process a chat request (non-streaming).
   */
  async chat(request: IChatRequest): Promise<IChatResponse> {
    const { message, sessionId, namespace = appConfig.pinecone.namespace } = request;
    const totalStart = Date.now();

    if (!message || message.trim().length === 0) {
      throw new ValidationError('Message cannot be empty');
    }
    if (message.length > CHAT_CONSTANTS.MAX_MESSAGE_LENGTH) {
      throw new ValidationError(
        `Message exceeds maximum length of ${CHAT_CONSTANTS.MAX_MESSAGE_LENGTH}`,
      );
    }

    const explicitDocIds = this.resolveRequestedDocumentIds(request);
    const session = memoryService.getOrCreateSession(sessionId, namespace, explicitDocIds);
    const activeDocumentIds = explicitDocIds ?? session.documentIds ?? [];
    const scopeKey = this.getScopeKey(activeDocumentIds);

    logger.info('Chat request', {
      sessionId,
      namespace,
      documentIds: activeDocumentIds,
      messageLength: message.length,
    });

    // Only keep history from the same active document scope so unrelated docs never leak in
    const history = session.messages
      .filter((m) => m.role !== 'system' && (m.documentScopeKey ?? '__all__') === scopeKey)
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    // Contextualize follow-up question within the active document scope
    let standaloneQuestion = message;
    if (history.length > 0) {
      const standAlonePrompt = buildStandaloneQuestionPrompt(message, history);
      try {
        standaloneQuestion = await this.groqService.generate(standAlonePrompt);
      } catch {
        standaloneQuestion = message;
      }
    }

    // Retrieve chunks strictly filtered by activeDocumentIds
    const embeddingStart = Date.now();
    const chunks = await this.retrieverService.retrieve(
      standaloneQuestion,
      namespace,
      undefined,
      activeDocumentIds,
    );
    const retrievalTime = elapsed(embeddingStart);

    // If no relevant chunks exist in the selected scope, do NOT ask LLM to guess from history
    if (chunks.length === 0) {
      logger.warn('No relevant chunks found in selected document scope', {
        sessionId,
        namespace,
        documentIds: activeDocumentIds,
      });

      memoryService.addMessage(sessionId, {
        role: 'user',
        content: message,
        timestamp: new Date(),
        documentScopeKey: scopeKey,
      });
      memoryService.addMessage(sessionId, {
        role: 'assistant',
        content: NO_INFORMATION_RESPONSE,
        timestamp: new Date(),
        documentScopeKey: scopeKey,
      });

      return {
        answer: NO_INFORMATION_RESPONSE,
        sources: [],
        sessionId,
        timings: {
          embedding: retrievalTime,
          retrieval: retrievalTime,
          generation: 0,
          total: elapsed(totalStart),
        },
      };
    }

    // Build grounded prompt
    const ragPrompt = buildRagPrompt(
      message,
      chunks.map((c) => ({
        text: c.text,
        filename: c.filename,
        page: c.page,
        chunkIndex: c.chunkIndex,
      })),
      history,
    );

    // Generate response
    const generationStart = Date.now();
    const answer = await this.groqService.generate(ragPrompt, RAG_SYSTEM_PROMPT);
    const generationTime = elapsed(generationStart);

    // Persist messages with scope key
    memoryService.addMessage(sessionId, {
      role: 'user',
      content: message,
      timestamp: new Date(),
      documentScopeKey: scopeKey,
    });
    memoryService.addMessage(sessionId, {
      role: 'assistant',
      content: answer,
      timestamp: new Date(),
      documentScopeKey: scopeKey,
    });

    const sources = this.buildSources(chunks);
    const totalTime = elapsed(totalStart);
    logger.info('Chat completed', { sessionId, totalTime, sources: sources.length });

    return {
      answer,
      sources,
      sessionId,
      timings: {
        embedding: retrievalTime,
        retrieval: retrievalTime,
        generation: generationTime,
        total: totalTime,
      },
    };
  }

  /**
   * Process a streaming chat request — calls onChunk for each token.
   */
  async streamChat(
    request: IChatRequest,
    onChunk: (chunk: string) => void,
    onSources: (sources: ISourceCitation[]) => void,
  ): Promise<IChatResponse> {
    const { message, sessionId, namespace = appConfig.pinecone.namespace } = request;
    const totalStart = Date.now();

    if (!message || message.trim().length === 0) {
      throw new ValidationError('Message cannot be empty');
    }

    const explicitDocIds = this.resolveRequestedDocumentIds(request);
    const session = memoryService.getOrCreateSession(sessionId, namespace, explicitDocIds);
    const activeDocumentIds = explicitDocIds ?? session.documentIds ?? [];
    const scopeKey = this.getScopeKey(activeDocumentIds);

    logger.info('Stream chat request', {
      sessionId,
      namespace,
      documentIds: activeDocumentIds,
    });

    const history = session.messages
      .filter((m) => m.role !== 'system' && (m.documentScopeKey ?? '__all__') === scopeKey)
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    let standaloneQuestion = message;
    if (history.length > 0) {
      const standAlonePrompt = buildStandaloneQuestionPrompt(message, history);
      try {
        standaloneQuestion = await this.groqService.generate(standAlonePrompt);
      } catch {
        standaloneQuestion = message;
      }
    }

    const embeddingStart = Date.now();
    const chunks = await this.retrieverService.retrieve(
      standaloneQuestion,
      namespace,
      undefined,
      activeDocumentIds,
    );
    const retrievalTime = elapsed(embeddingStart);

    if (chunks.length === 0) {
      onSources([]);
      onChunk(NO_INFORMATION_RESPONSE);

      memoryService.addMessage(sessionId, {
        role: 'user',
        content: message,
        timestamp: new Date(),
        documentScopeKey: scopeKey,
      });
      memoryService.addMessage(sessionId, {
        role: 'assistant',
        content: NO_INFORMATION_RESPONSE,
        timestamp: new Date(),
        documentScopeKey: scopeKey,
      });

      return {
        answer: NO_INFORMATION_RESPONSE,
        sources: [],
        sessionId,
        timings: {
          embedding: retrievalTime,
          retrieval: retrievalTime,
          generation: 0,
          total: elapsed(totalStart),
        },
      };
    }

    const sources = this.buildSources(chunks);
    onSources(sources);

    const ragPrompt = buildRagPrompt(
      message,
      chunks.map((c) => ({
        text: c.text,
        filename: c.filename,
        page: c.page,
        chunkIndex: c.chunkIndex,
      })),
      history,
    );

    const generationStart = Date.now();
    const fullAnswer = await this.groqService.streamGenerate(ragPrompt, RAG_SYSTEM_PROMPT, onChunk);
    const generationTime = elapsed(generationStart);

    memoryService.addMessage(sessionId, {
      role: 'user',
      content: message,
      timestamp: new Date(),
      documentScopeKey: scopeKey,
    });
    memoryService.addMessage(sessionId, {
      role: 'assistant',
      content: fullAnswer,
      timestamp: new Date(),
      documentScopeKey: scopeKey,
    });

    return {
      answer: fullAnswer,
      sources,
      sessionId,
      timings: {
        embedding: retrievalTime,
        retrieval: retrievalTime,
        generation: generationTime,
        total: elapsed(totalStart),
      },
    };
  }
}
