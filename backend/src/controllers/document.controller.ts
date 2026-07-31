import { Request, Response, NextFunction } from 'express';
import { DocumentService } from '../services/document.service';
import { UploadService } from '../services/upload.service';
import { successResponse } from '../utils/response';
import { HTTP_STATUS } from '../constants';
import { UploadError } from '../errors';
import logger from '../logger';
import { appConfig } from '../config/app.config';

export class DocumentController {
  constructor(
    private readonly documentService: DocumentService,
    private readonly uploadService: UploadService,
  ) {}

  listDocuments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { namespace } = req.query as { namespace?: string };
      const documents = this.documentService.listDocuments(namespace);
      res.json(successResponse(documents));
    } catch (error) {
      next(error);
    }
  };

  getDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const document = this.documentService.getDocument(id as string);
      res.json(successResponse(document));
    } catch (error) {
      next(error);
    }
  };

  uploadDocuments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        throw new UploadError('No files provided');
      }

      const namespace =
        (req.body as { namespace?: string }).namespace ?? appConfig.pinecone.namespace;

      logger.info(`Uploading ${files.length} file(s) to namespace '${namespace}'`);

      const results = await this.uploadService.processFiles(files, namespace);

      res.status(HTTP_STATUS.CREATED).json(
        successResponse({
          documents: results.map((r) => r.document),
          totalChunks: results.reduce((sum, r) => sum + r.chunkCount, 0),
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  deleteDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      await this.documentService.deleteDocument(id as string);
      res.status(HTTP_STATUS.NO_CONTENT).send();
    } catch (error) {
      next(error);
    }
  };

  getStatistics = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.documentService.getStatistics();
      res.json(successResponse(stats));
    } catch (error) {
      next(error);
    }
  };
}
