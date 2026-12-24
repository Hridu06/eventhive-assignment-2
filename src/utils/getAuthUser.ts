import { Request } from "express";
import AppError from "./AppError";
import type { JwtUserPayload } from "../types/express";

// Returns req.user on protected routes (set by auth middleware)
const getAuthUser = (req: Request): JwtUserPayload => {
  if (!req.user) {
    throw new AppError(401, "Unauthorized");
  }

  return req.user;
};

export default getAuthUser;
