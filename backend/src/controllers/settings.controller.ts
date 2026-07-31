import { Request, Response, NextFunction } from 'express';
import { settingsRepository } from '../repositories/settings.repository';
import { successResponse } from '../utils/response';
import { ISettings } from '../interfaces';

export class SettingsController {
  getSettings = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const settings = settingsRepository.get();
      res.json(successResponse(settings));
    } catch (error) {
      next(error);
    }
  };

  updateSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const updates = req.body as Partial<ISettings>;
      const settings = settingsRepository.update(updates);
      res.json(successResponse(settings, 'Settings updated'));
    } catch (error) {
      next(error);
    }
  };
}
