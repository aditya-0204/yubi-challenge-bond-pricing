# High-Precision Bond Pricing Engine

Deterministic bond pricing and price-elasticity API with a React client, shared Zod contracts, MongoDB persistence, and bounded worker-thread bulk pricing.

## Architecture and request flow

```text
React form
  -> src/client/api/client.ts
  -> Express route and shared Zod validation
  -> pricing controller
  -> Decimal.js cash-flow, day-count, pricing, yield, and risk services
  -> string-valued result
```

`POST /api/price` returns its generated cash-flow schedule with each payment date and coupon, principal, and total amounts; the client renders these rows in the cash-flow table. Bulk pricing validates each item independently, assigns valid items to a bounded `worker_threads` pool, and returns outcomes in input order. A failed item or worker is returned in that item's result slot. When a request includes a bond ID, the main thread attempts to persist its pricing result; persistence failure does not discard the price. Shared schemas and inferred types live in [src/shared/schemas.ts](src/shared/schemas.ts). API controllers and routes are in [src/server/controllers](src/server/controllers) and [src/server/routes](src/server/routes); financial calculations are in [src/server/services](src/server/services).

Bond schedules are generated backward from maturity and reject stub periods. Requests may set `terms.businessDayConvention` to `unadjusted` (the default), `following`, `modified following`, or `preceding`, with an optional `terms.holidays` list of `YYYY-MM-DD` dates. Coupon accrual periods stay on unadjusted contractual dates; cash flows are discounted using their adjusted payment dates. The implementation uses weekends and only the holidays supplied with the request, not an external holiday calendar. Rates are decimals (`0.06` means 6%); API decimal outputs are strings.

## Requirements

- Node.js 22 or later and npm
- Docker with Docker Compose for `make run` and `make bench`
- GNU Make for the Makefile targets

Dependencies and container image tags are pinned. Use `npm ci` to install the locked npm dependencies.
The Docker build uses a separate pinned manifest containing only runtime and build dependencies; test-only tools remain in the root npm lockfile.

## Local commands

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

`npm test` builds the server worker entry point before Vitest. Database integration tests use `mongodb-memory-server`.

## Container commands

```sh
make run       # Build/start frontend, API, and MongoDB, POST sample, print JSON result
make bench     # Build/start API and MongoDB, run the k6 single/bulk pricing test
make test      # Run npm test
make stop      # Stop Compose services
```

With Compose running, open `http://localhost:3000` to view the React frontend; the same service hosts the API. For local UI development, run `npm run dev` and keep the API available on port 3000; Vite proxies `/api` requests to it. The Compose stack uses MongoDB's health check before starting the API, and k6 waits for the API health check. See [docker-compose.yml](docker-compose.yml), [tests/k6/pricing.js](tests/k6/pricing.js), and the sample request at [samples/pricing-request.json](samples/pricing-request.json). Configure `K6_VUS`, `K6_DURATION`, `K6_BULK_SIZE`, and `BASE_URL` through the environment. The benchmark reports per-operation p95/p99 latency, request throughput, check pass rate, and error rates.

## API routes

- `GET /api/health`
- `POST /api/price` - direct yield or market curve plus credit spread
- `POST /api/price/bulk` - bounded batch with ordered per-item outcomes
- `POST /api/yield` - yield from clean price
- `POST /api/elasticity` - price elasticity from observations

See [tests/api.test.ts](tests/api.test.ts) and [tests/fixtures/valid-inputs.json](tests/fixtures/valid-inputs.json) for request and response examples.
