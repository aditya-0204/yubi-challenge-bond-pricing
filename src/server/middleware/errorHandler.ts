import type { ErrorRequestHandler } from "express";
import { HttpError } from "./httpError.js";

interface BodyParserError extends Error {
  status?: number;
  type?: string;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return error instanceof Error && ("status" in error || "type" in error);
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    });
    return;
  }

  if (isBodyParserError(error)) {
    if (error.type === "entity.too.large" || error.status === 413) {
      response.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Request payload is too large" } });
      return;
    }
    if (error.type === "entity.parse.failed" || error.status === 400) {
      response.status(400).json({ error: { code: "MALFORMED_JSON", message: "Request body must be valid JSON" } });
      return;
    }
  }

  if (error instanceof RangeError) {
    response.status(422).json({ error: { code: "INVALID_FINANCIAL_INPUT", message: error.message } });
    return;
  }

  response.status(500).json({ error: { code: "INTERNAL_SERVER_ERROR", message: "An internal server error occurred" } });
};
