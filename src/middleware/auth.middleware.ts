import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import AppError from "../utils/AppError";
import type { JwtUserPayload, UserRole } from "../types/express";

const ROLES: UserRole[] = ["attendee", "organizer"];

const isUserPayload = (value: unknown): value is JwtUserPayload => {
  if (typeof value !== "object" || value === null) return false;

  const payload = value as Record<string, unknown>;

  return (
    typeof payload.id === "number" &&
    typeof payload.role === "string" &&
    ROLES.includes(payload.role as UserRole)
  );
};

/**
 * Verifies the JWT and attaches { id, role } to req.user.
 * Accepts both "Bearer <token>" and "<token>" in the Authorization header.
 * Pass roles to restrict access (403 when the role does not match).
 */
const auth =
  (...allowedRoles: UserRole[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization?.trim();

    if (!header) {
      throw new AppError(401, "Unauthorized: token is missing");
    }

    const token = /^bearer\s+/i.test(header)
      ? header.replace(/^bearer\s+/i, "").trim()
      : header;

    if (!token) {
      throw new AppError(401, "Unauthorized: token is missing");
    }

    let decoded: unknown;

    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      throw new AppError(401, "Unauthorized: invalid or expired token");
    }

    if (!isUserPayload(decoded)) {
      throw new AppError(401, "Unauthorized: invalid token payload");
    }

    req.user = { id: decoded.id, role: decoded.role };

    if (allowedRoles.length && !allowedRoles.includes(decoded.role)) {
      throw new AppError(403, "Forbidden: you do not have permission to perform this action");
    }

    next();
  };

export default auth;
