import http from "k6/http";
import { check } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";

const baseUrl = (__ENV.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const vus = Number(__ENV.VUS || 4);
const duration = __ENV.DURATION || "30s";
const bulkSize = Number(__ENV.BULK_SIZE || 10);

const singleLatency = new Trend("single_pricing_duration", true);
const bulkLatency = new Trend("bulk_pricing_duration", true);
const singleErrors = new Rate("single_pricing_error_rate");
const bulkErrors = new Rate("bulk_pricing_error_rate");
const singleRequests = new Counter("single_pricing_requests");
const bulkRequests = new Counter("bulk_pricing_requests");

const pricingRequest = {
  terms: {
    faceValue: 100,
    couponRate: 0.05,
    paymentFrequencyPerYear: 1,
    settlementDate: "2026-01-01",
    maturityDate: "2028-01-01",
    dayCountConvention: "ACT/ACT ICMA",
    currency: "USD",
  },
  yieldRate: 0.06,
};
const bulkItems = Array.from({ length: bulkSize }, (_, index) => ({
  ...pricingRequest,
  yieldRate: 0.03 + index * 0.001,
}));

function parseJson(response) {
  try {
    return response.json();
  } catch {
    return null;
  }
}

function hasValidPrice(response) {
  const body = parseJson(response);
  return response.status === 200 && body !== null && typeof body.price === "string";
}

function hasValidBulkPrices(response) {
  const body = parseJson(response);
  return response.status === 200 && body !== null && Array.isArray(body.results) &&
    body.results.length === bulkSize &&
    body.results.every((result, index) => typeof result.price === "string" && result.error === undefined &&
      result.yieldRate === String(bulkItems[index]?.yieldRate));
}

export const options = {
  vus,
  duration,
  thresholds: {
    checks: ["rate>0.99"],
    http_req_failed: ["rate<0.01"],
    single_pricing_duration: ["p(95)<2000", "p(99)<5000"],
    bulk_pricing_duration: ["p(95)<10000", "p(99)<20000"],
    single_pricing_error_rate: ["rate<0.01"],
    bulk_pricing_error_rate: ["rate<0.01"],
  },
};

export default function () {
  const headers = { "Content-Type": "application/json" };

  const single = http.post(`${baseUrl}/api/price`, JSON.stringify(pricingRequest), {
    headers,
    tags: { pricing_type: "single" },
  });
  const singleOk = check(single, {
    "single pricing returns HTTP 200": (response) => response.status === 200,
    "single pricing returns a decimal price": hasValidPrice,
  });
  singleLatency.add(single.timings.duration);
  singleErrors.add(!singleOk);
  singleRequests.add(1);

  const bulk = http.post(`${baseUrl}/api/price/bulk`, JSON.stringify({
    items: bulkItems,
  }), {
    headers,
    tags: { pricing_type: "bulk" },
  });
  const bulkOk = check(bulk, {
    "bulk pricing returns HTTP 200": (response) => response.status === 200,
    "bulk pricing returns an ordered result for every item": hasValidBulkPrices,
  });
  bulkLatency.add(bulk.timings.duration);
  bulkErrors.add(!bulkOk);
  bulkRequests.add(1);
}

export function handleSummary(data) {
  const metric = (name) => data.metrics[name]?.values ?? {};
  const summary = {
    baseUrl,
    checksPassRate: metric("checks").rate,
    httpErrorRate: metric("http_req_failed").rate,
    single: {
      p95Ms: metric("single_pricing_duration")["p(95)"],
      p99Ms: metric("single_pricing_duration")["p(99)"],
      requestsPerSecond: metric("single_pricing_requests").rate,
      errorRate: metric("single_pricing_error_rate").rate,
    },
    bulk: {
      p95Ms: metric("bulk_pricing_duration")["p(95)"],
      p99Ms: metric("bulk_pricing_duration")["p(99)"],
      requestsPerSecond: metric("bulk_pricing_requests").rate,
      errorRate: metric("bulk_pricing_error_rate").rate,
      itemsPerSecond: (metric("bulk_pricing_requests").rate ?? 0) * bulkSize,
    },
    httpRequestsPerSecond: metric("http_reqs").rate,
  };

  return { stdout: `k6 pricing benchmark summary\n${JSON.stringify(summary, null, 2)}\n` };
}
