import { z } from "zod";
import { positiveIntSchema } from "../../utils/commonValidation";

const requiredText = (field: string) =>
  z
    .string({ error: `${field} is required` })
    .trim()
    .min(1, `${field} is required`);

const dateSchema = z
  .string({ error: "Date is required" })
  .trim()
  .min(1, "Date is required")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Date must be a valid date-time");

const priceSchema = z
  .number({ error: "Price must be a number" })
  .min(0, "Price must be 0 or greater")
  .max(9999999999.99, "Price is too large")
  .refine(
    (value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6,
    "Price can have at most 2 decimal places"
  );

export const createEventSchema = z.object({
  title: requiredText("Title"),
  description: requiredText("Description"),
  category: requiredText("Category"),
  date: dateSchema,
  location: requiredText("Location"),
  total_seats: positiveIntSchema("total_seats"),
  price: priceSchema,
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update",
  });

export const eventQuerySchema = z.object({
  search: z.string({ error: "Search must be a single string" }).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
