import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import AppError from "../utils/AppError";

interface PgError {
  code: string;
}

const isPgError = (error: unknown): error is PgError =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  typeof (error as { code: unknown }).code === "string";

// Express body parser error (malformed JSON)
const isBodyParseError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "type" in error &&
  (error as { type: unknown }).type === "entity.parse.failed";

const errorHandler = (
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (res.headersSent) {
    next(error);
    return;
  }

  // Custom application errors
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.errors ? { errors: error.errors } : {}),
    });
    return;
  }

  // Zod validation errors
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      })),
    });
    return;
  }

  // Malformed JSON body
  if (isBodyParseError(error)) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON body",
    });
    return;
  }

  // PostgreSQL errors (never expose raw SQL errors)
  if (isPgError(error)) {
    switch (error.code) {
      case "23505": // unique_violation
        res.status(409).json({ success: false, message: "Resource already exists" });
        return;
      case "23514": // check_violation
      case "23502": // not_null_violation
      case "23503": // foreign_key_violation
      case "22P02": // invalid_text_representation
      case "22007": // invalid_datetime_format
      case "22008": // datetime_field_overflow
      case "22003": // numeric_value_out_of_range
        res.status(400).json({ success: false, message: "Invalid request data" });
        return;
    }
  }

  console.error(error);

  res.status(500).json({
    success: false,
    message: "Internal Server Error",
  });
};

export default errorHandler;
