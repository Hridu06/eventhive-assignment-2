import { Request, Response, NextFunction } from "express";
import { ZodType } from "zod";
import AppError, { ErrorDetail } from "../utils/AppError";

interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

type RequestPart = keyof ValidationSchemas;

const validate =
  (schemas: ValidationSchemas) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const errors: ErrorDetail[] = [];
    const parts: RequestPart[] = ["params", "query", "body"];

    for (const part of parts) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part]);

      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.length ? issue.path.join(".") : part,
            message: issue.message,
          });
        }
      } else if (part === "body") {
        // Replace body with the parsed (trimmed / stripped) data
        req.body = result.data;
      }
    }

    if (errors.length) {
      throw new AppError(400, "Validation Error", errors);
    }

    next();
  };

export default validate;
