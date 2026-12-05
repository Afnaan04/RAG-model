import { Request, Response, NextFunction } from 'express';
import { ChatService } from '../services/chat.service';
import { memoryService } from '../services/chat/memory.service';
import { IChatRequest, ISourceCitation } from '../interfaces';
import { successResponse } from '../utils/response';
import logger from '../logger';
import { CHAT_CONSTANTS } from '../constants';

export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * POST /api/chat — non-streaming chat response.
   */
  chat = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const chatRequest = req.body as IChatRequest;
      const response = await this.chatService.chat(chatRequest);
      res.json(successResponse(response));
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/chat/stream — Server-Sent Events streaming response.
   */
  streamChat = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const chatRequest = req.body as IChatRequest;

      // Configure SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      // Heartbeat to keep connection alive
      const heartbeat = setInterval(() => {
        if (!res.writableEnded) {
          res.write(': heartbeat\n\n');
        }
      }, CHAT_CONSTANTS.STREAM_HEARTBEAT_MS);

      const sendEvent = (event: string, data: unknown): void => {
        if (!res.writableEnded) {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        }
      };

      const onChunk = (chunk: string): void => {
        sendEvent('chunk', { content: chunk });
      };

      const onSources = (sources: ISourceCitation[]): void => {
        sendEvent('sources', { sources });
      };

      req.on('close', () => {
        clearInterval(heartbeat);
        logger.debug('SSE connection closed by client');
      });

      try {
        const response = await this.chatService.streamChat(chatRequest, onChunk, onSources);
        sendEvent('done', {
          sessionId: response.sessionId,
          timings: response.timings,
        });
      } catch (streamError) {
        sendEvent('error', {
          message: streamError instanceof Error ? streamError.message : 'Streaming failed',
        });
      } finally {
        clearInterval(heartbeat);
        if (!res.writableEnded) {
          res.end();
        }
      }
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/chat/sessions — list all active sessions.
   */
  listSessions = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const sessions = memoryService.getAllSessions().map((s) => ({
        sessionId: s.sessionId as string,
        messageCount: s.messages.length,
        namespace: s.namespace,
        documentIds: s.documentIds ?? [],
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        lastMessage: s.messages.at(-1)?.content.slice(0, 80) ?? '',
      }));
      res.json(successResponse(sessions));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/chat/sessions/:sessionId — get session history.
   */
  getSession = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { sessionId } = req.params;
      const history = memoryService.getHistory(sessionId as string);
      const meta = memoryService.getSessionMetadata(sessionId as string);
      res.json(
        successResponse({
          sessionId,
          messages: history,
          documentIds: meta?.documentIds ?? [],
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /api/chat/sessions/:sessionId — clear session.
   */
  deleteSession = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { sessionId } = req.params;
      memoryService.deleteSession(sessionId as string);
      res.json(successResponse(null, 'Session deleted'));
    } catch (error) {
      next(error);
    }
  };
}
