import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { appConfig } from '../config/app.config';
import { UploadError } from '../errors';
import { Request } from 'express';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, appConfig.upload.path);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueSuffix);
  },
});

function fileFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback): void {
  const ext = path.extname(file.originalname).toLowerCase() as string;
  const isAllowedMime = appConfig.upload.allowedMimeTypes.includes(
    file.mimetype as (typeof appConfig.upload.allowedMimeTypes)[number],
  );
  const isAllowedExt = appConfig.upload.allowedExtensions.includes(
    ext as (typeof appConfig.upload.allowedExtensions)[number],
  );

  if (isAllowedMime || isAllowedExt) {
    cb(null, true);
  } else {
    cb(
      new UploadError(
        `Unsupported file type: '${ext}'. Allowed: ${appConfig.upload.allowedExtensions.join(', ')}`,
      ),
    );
  }
}

export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: appConfig.upload.maxFileSize,
    files: 10, // max 10 files per upload
  },
});
