import type { RequestHandler } from "express";
import type { z } from "zod";
import { HttpError } from "./httpError.js";

export function validateBody<T extends z.ZodType>(schema: T): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(new HttpError(422, "Request validation failed", "VALIDATION_ERROR", result.error.issues));
      return;
    }

    request.body = result.data;
    next();
  };
}
