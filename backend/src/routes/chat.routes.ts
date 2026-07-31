import { Router } from 'express';
import { ChatController } from '../controllers/chat.controller';
import { validate } from '../middlewares/validate.middleware';
import { chatRequestSchema } from '../validators';
import { chatLimiter } from '../middlewares/rate-limit.middleware';
import { ChatService } from '../services/chat.service';
import { RetrieverService } from '../services/retriever/retriever.service';
import { GroqService } from '../services/llm/groq.service';
import { EmbeddingService } from '../services/embeddings/embedding.service';
import { PineconeService } from '../services/vectorstore/pinecone.service';

const embeddingService = new EmbeddingService();
const pineconeService = new PineconeService();
const groqService = new GroqService();
const retrieverService = new RetrieverService(embeddingService, pineconeService);
const chatService = new ChatService(retrieverService, groqService);
const controller = new ChatController(chatService);

const router: Router = Router();

router.post('/', chatLimiter, validate(chatRequestSchema), controller.chat);
router.post('/stream', chatLimiter, validate(chatRequestSchema), controller.streamChat);
router.get('/sessions', controller.listSessions);
router.get('/sessions/:sessionId', controller.getSession);
router.delete('/sessions/:sessionId', controller.deleteSession);

export default router;
