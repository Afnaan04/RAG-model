import { Router } from 'express';
import { SettingsController } from '../controllers/settings.controller';
import { validate } from '../middlewares/validate.middleware';
import { settingsUpdateSchema } from '../validators';

const controller = new SettingsController();
const router: Router = Router();

router.get('/', controller.getSettings);
router.put('/', validate(settingsUpdateSchema), controller.updateSettings);

export default router;
