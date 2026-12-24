import { z } from "zod";

const MAX_INT = 2147483647;

// :id path parameter (positive integer within PostgreSQL INTEGER range)
export const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, "Id must be a positive integer")
    .refine((value) => Number(value) <= MAX_INT, "Id is out of range"),
});

export const positiveIntSchema = (field: string) =>
  z
    .number({ error: `${field} must be a number` })
    .int(`${field} must be an integer`)
    .min(1, "Must be at least 1")
    .max(MAX_INT, `${field} is too large`);
