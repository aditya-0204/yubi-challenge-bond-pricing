import { Router } from "express";
import {
  bulkPriceRequestSchema,
  elasticityRequestSchema,
  priceRequestSchema,
  yieldRequestSchema,
} from "../../shared/schemas.js";
import {
  createBulkPriceController,
  createPriceController,
  elasticityController,
  healthController,
  yieldController,
  type PricingResultSaver,
} from "../controllers/apiController.js";
import { validateBody } from "../middleware/validateBody.js";

export function createApiRouter(savePricingResult?: PricingResultSaver): Router {
  const router = Router();

  router.get("/health", healthController);
  router.post("/price/bulk", validateBody(bulkPriceRequestSchema), createBulkPriceController(savePricingResult));
  router.post("/price", validateBody(priceRequestSchema), createPriceController(savePricingResult));
  router.post("/yield", validateBody(yieldRequestSchema), yieldController);
  router.post("/elasticity", validateBody(elasticityRequestSchema), elasticityController);

  return router;
}
