import {
  elasticityRequestSchema,
  elasticityResponseSchema,
  priceRequestSchema,
  pricingApiResponseSchema,
  type ElasticityRequest,
  type ElasticityResponse,
  type PriceRequest,
  type PricingApiResponse,
} from "../../shared/schemas.js";

interface ApiErrorBody {
  error?: {
    message?: unknown;
  };
}

function errorMessage(body: unknown, status: number, operation = "Pricing"): string {
  if (typeof body === "object" && body !== null && "error" in body) {
    const message = (body as ApiErrorBody).error?.message;
    if (typeof message === "string" && message.trim() !== "") return message;
  }
  return `${operation} request failed (${status})`;
}

/** Sends bond terms and a yield to the pricing API, validating both sides of the wire. */
export async function priceBond(request: PriceRequest, fetcher: typeof fetch = fetch): Promise<PricingApiResponse> {
  const validatedRequest = priceRequestSchema.parse(request);
  let response: Response;
  try {
    response = await fetcher("/api/price", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validatedRequest),
    });
  } catch (error: unknown) {
    if (error instanceof Error) throw new Error(`Unable to reach the pricing service: ${error.message}`, { cause: error });
    throw new Error("Unable to reach the pricing service");
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("Pricing service returned an invalid response");
  }

  if (!response.ok) throw new Error(errorMessage(body, response.status));
  const parsed = pricingApiResponseSchema.safeParse(body);
  if (!parsed.success) throw new Error("Pricing service returned an invalid response");
  return parsed.data;
}

/** Sends two or more price/quantity observations to the elasticity API. */
export async function calculateElasticity(
  request: ElasticityRequest,
  fetcher: typeof fetch = fetch,
): Promise<ElasticityResponse> {
  const validatedRequest = elasticityRequestSchema.parse(request);
  let response: Response;
  try {
    response = await fetcher("/api/elasticity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validatedRequest),
    });
  } catch (error: unknown) {
    if (error instanceof Error) throw new Error(`Unable to reach the elasticity service: ${error.message}`, { cause: error });
    throw new Error("Unable to reach the elasticity service");
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("Elasticity service returned an invalid response");
  }

  if (!response.ok) throw new Error(errorMessage(body, response.status, "Elasticity"));
  const parsed = elasticityResponseSchema.safeParse(body);
  if (!parsed.success) throw new Error("Elasticity service returned an invalid response");
  return parsed.data;
}
