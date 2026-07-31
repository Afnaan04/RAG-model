import { IChatRequest, IChatResponse, ISourceCitation } from '../interfaces';
import { RetrieverService } from './retriever/retriever.service';
import { GroqService } from './llm/groq.service';
import { memoryService } from './chat/memory.service';
import {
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
 * Question → Contextualize → Retrieve → Prompt → Generate → Respond
 */
export class ChatService {
  constructor(
    private readonly retrieverService: RetrieverService,
    private readonly groqService: GroqService,
  ) {}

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

    logger.info(`Chat request`, { sessionId, namespace, messageLength: message.length });

    // 1. Get / create session and retrieve conversation history
    const session = memoryService.getOrCreateSession(sessionId, namespace);
    const history = session.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    // 2. Contextualize follow-up question so retrieval is accurate
    let standaloneQuestion = message;
    if (history.length > 0) {
      const standAlonePrompt = buildStandaloneQuestionPrompt(message, history);
      try {
        standaloneQuestion = await this.groqService.generate(standAlonePrompt);
      } catch {
        standaloneQuestion = message; // Fall back gracefully
      }
    }

    // 3. Retrieve relevant chunks
    const embeddingStart = Date.now();
    const chunks = await this.retrieverService.retrieve(standaloneQuestion, namespace);
    const retrievalTime = elapsed(embeddingStart);

    if (chunks.length === 0) {
      logger.warn('No relevant chunks found', { sessionId, namespace });
    }

    // 4. Build prompt with context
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

    // 5. Generate response
    const generationStart = Date.now();
    const answer = await this.groqService.generate(ragPrompt, RAG_SYSTEM_PROMPT);
    const generationTime = elapsed(generationStart);

    // 6. Persist messages to session
    memoryService.addMessage(sessionId, {
      role: 'user',
      content: message,
      timestamp: new Date(),
    });
    memoryService.addMessage(sessionId, {
      role: 'assistant',
      content: answer,
      timestamp: new Date(),
    });

    // 7. Build deduplicated source citations
    const sources: ISourceCitation[] = uniqueBy(
      chunks.map((c) => ({
        filename: c.filename,
        score: Math.round(c.score * 1000) / 1000,
        page: c.page,
        documentId: c.documentId,
        chunkIndex: c.chunkIndex,
      })),
      (s) => `${s.documentId}_${s.chunkIndex}`,
    );

    const totalTime = elapsed(totalStart);
    logger.info(`Chat completed`, { sessionId, totalTime, sources: sources.length });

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

    logger.info(`Stream chat request`, { sessionId, namespace });

    const session = memoryService.getOrCreateSession(sessionId, namespace);
    const history = session.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    // Contextualize question for retrieval accuracy
    let standaloneQuestion = message;
    if (history.length > 0) {
      const standAlonePrompt = buildStandaloneQuestionPrompt(message, history);
      try {
        standaloneQuestion = await this.groqService.generate(standAlonePrompt);
      } catch {
        standaloneQuestion = message;
      }
    }

    // Retrieve chunks
    const embeddingStart = Date.now();
    const chunks = await this.retrieverService.retrieve(standaloneQuestion, namespace);
    const retrievalTime = elapsed(embeddingStart);

    // Send sources before streaming starts
    const sources: ISourceCitation[] = uniqueBy(
      chunks.map((c) => ({
        filename: c.filename,
        score: Math.round(c.score * 1000) / 1000,
        page: c.page,
        documentId: c.documentId,
        chunkIndex: c.chunkIndex,
      })),
      (s) => `${s.documentId}_${s.chunkIndex}`,
    );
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

    // Stream generation
    const generationStart = Date.now();
    const fullAnswer = await this.groqService.streamGenerate(ragPrompt, RAG_SYSTEM_PROMPT, onChunk);
    const generationTime = elapsed(generationStart);

    // Save to memory
    memoryService.addMessage(sessionId, { role: 'user', content: message, timestamp: new Date() });
    memoryService.addMessage(sessionId, {
      role: 'assistant',
      content: fullAnswer,
      timestamp: new Date(),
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
