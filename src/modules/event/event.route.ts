import { Router } from "express";
import auth from "../../middleware/auth.middleware";
import validate from "../../middleware/validate.middleware";
import { idParamSchema } from "../../utils/commonValidation";
import { eventController } from "./event.controller";
import { createEventSchema, eventQuerySchema, updateEventSchema } from "./event.validation";

const router = Router();

router.post(
  "/",
  auth("organizer"),
  validate({ body: createEventSchema }),
  eventController.createEvent
);

router.get("/", validate({ query: eventQuerySchema }), eventController.getAllEvents);

router.get("/:id", validate({ params: idParamSchema }), eventController.getEventById);

// Ownership is checked in the service (404 first, then 403 for anyone who is not the owner)
router.patch(
  "/:id",
  auth(),
  validate({ params: idParamSchema, body: updateEventSchema }),
  eventController.updateEvent
);

router.delete(
  "/:id",
  auth(),
  validate({ params: idParamSchema }),
  eventController.deleteEvent
);

export default router;
