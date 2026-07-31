import { Router } from 'express';
import { DocumentController } from '../controllers/document.controller';
import { uploadMiddleware } from '../middlewares/upload.middleware';
import { uploadLimiter } from '../middlewares/rate-limit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { documentIdSchema, listDocumentsQuerySchema } from '../validators';
import { DocumentService } from '../services/document.service';
import { UploadService } from '../services/upload.service';
import { PineconeService } from '../services/vectorstore/pinecone.service';
import { EmbeddingService } from '../services/embeddings/embedding.service';
import { ChunkService } from '../services/chunkers/chunk.service';

const pineconeService = new PineconeService();
const embeddingService = new EmbeddingService();
const chunkService = new ChunkService();
const uploadService = new UploadService(chunkService, embeddingService, pineconeService);
const documentService = new DocumentService(pineconeService);
const controller = new DocumentController(documentService, uploadService);

const router: Router = Router();

router.get('/', validate(listDocumentsQuerySchema, 'query'), controller.listDocuments);
router.get('/statistics', controller.getStatistics);
router.get('/:id', validate(documentIdSchema, 'params'), controller.getDocument);
router.post(
  '/upload',
  uploadLimiter,
  uploadMiddleware.array('files', 10),
  controller.uploadDocuments,
);
router.delete('/:id', validate(documentIdSchema, 'params'), controller.deleteDocument);

export default router;
