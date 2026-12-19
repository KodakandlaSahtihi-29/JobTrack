import { Router } from 'express';
import { createApplicationController } from '../controllers/applicationController.js';

export const createApplicationRouter = (ApplicationModel) => {
  const router = Router();
  const controller = createApplicationController(ApplicationModel);

  // Mount /stats before /:id so "stats" is never treated as an ObjectId.
  router.get('/stats', controller.getApplicationStats);

  router.route('/').get(controller.getApplications).post(controller.createApplication);

  router
    .route('/:id')
    .get(controller.getApplicationById)
    .put(controller.updateApplication)
    .patch(controller.updateApplication)
    .delete(controller.deleteApplication);

  return router;
};
