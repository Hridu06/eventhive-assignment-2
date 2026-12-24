import { z } from "zod";
import { positiveIntSchema } from "../../utils/commonValidation";

export const createBookingSchema = z.object({
  event_id: positiveIntSchema("event_id"),
  tickets_booked: positiveIntSchema("tickets_booked"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
