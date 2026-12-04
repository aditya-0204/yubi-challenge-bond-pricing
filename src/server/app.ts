import express, { type Express } from "express";
import { resolve } from "node:path";
import { createApiRouter } from "./routes/api.js";
import type { PricingResultSaver } from "./controllers/apiController.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { HttpError } from "./middleware/httpError.js";

export interface AppOptions {
  readonly savePricingResult?: PricingResultSaver;
  readonly jsonBodyLimit?: string;
  readonly staticRoot?: string;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: options.jsonBodyLimit ?? "1mb" }));
  app.use("/api", createApiRouter(options.savePricingResult));
  if (options.staticRoot !== undefined) {
    app.use(express.static(options.staticRoot));
    app.get("/", (_request, response) => {
      response.sendFile(resolve(options.staticRoot ?? ".", "index.html"));
    });
  }
  app.use((_request, _response, next) => {
    next(new HttpError(404, "Route not found", "NOT_FOUND"));
  });
  app.use(errorHandler);
  return app;
}

export const app = createApp();
