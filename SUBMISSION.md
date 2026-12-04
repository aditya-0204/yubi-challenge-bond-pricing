# Submission Header: Problem 1 - High-Precision Bond Pricing Engine

Candidate Name: Aditya Kumawat
Institution & Roll Identifier: Vellore Institute of Technology | 23BPS1185
GitHub Repository Link: https://github.com/aditya-0204/yubi-challenge-bond-pricing
Target Commit Hash: f955aecb0ccf27dcd01903751cf4013ea77fd25b

## 1. Problem Definition

Build a deterministic bond-pricing system that accepts bond terms and market data, generates contractual cash flows, and reports price and risk measures. It must handle day-count conventions, yield curves, credit spreads and price elasticity of demand without pricing lookup tables.

## 2. Solution Approach with Use Case

Use case: an analyst values a fixed-rate bond.

1. Enter bond terms, dates, day count and market yield. The API also accepts a yield curve with credit spread.
2. Shared schemas validate the request.
3. The engine builds the schedule and prices the cash flows.
4. The user reviews price, accrued interest, yield, duration, convexity and cash flows.
5. Price elasticity is calculated from supplied price and demand data.

Trade-off: Decimal.js is slower than binary floating point but avoids its decimal representation errors in financial arithmetic.

## 3. User Interface Design

A responsive React workspace places inputs beside results, risk metrics and cash flows, with an elasticity calculation. API decimal strings keep calculation precision; the interface rounds only for display.

## 4. System Architecture & Technical Approach

Express routes and the React client share Zod contracts. Pure services handle schedules, day counts, pricing, yield, risk and elasticity. MongoDB persistence of pricing results is optional.

Formulation: dirty price is the sum of discounted future cash flows; clean price equals dirty price minus accrued interest. Yield is solved numerically from price. Elasticity uses the midpoint arc method: percentage change in quantity over percentage change in price, each relative to the midpoint.

Curve yields use piecewise-linear tenor interpolation with flat endpoint extrapolation, plus the supplied credit spread. Coupon dates are generated backward from maturity. Supported day counts: 30/360 Bond Basis, 30E/360, ACT/360, ACT/365F and ACT/ACT ICMA. Payment dates may be unadjusted (default), following, modified following or preceding, using weekends and request-supplied holidays. Accrual stays on unadjusted dates; discounting uses adjusted payment dates. Bulk pricing uses a worker pool.

## 5. Invariants, Concurrency & Edge Conditions

Schemas reject invalid dates, non-finite values and invalid terms. Bulk results preserve request order and isolate item failures. Worker and sequential results matched exactly at every benchmarked size. `make test` passed 16 files and 75 tests on 2026-12-04. Tests cover business-day conventions, holidays, month ends, schedule boundaries, curve-plus-spread pricing, API validation, risk and elasticity. Stub periods are rejected as unsupported. No external holiday calendar is included.

## 6. Empirical Benchmarks & Performance Metrics

Environment: Windows 11 Home Single Language 64-bit (10.0.26300); Intel Core i7-1165G7, 4 cores/8 logical processors; about 15.7 GiB RAM. Docker Engine 29.10.1 (Linux x86_64, 8 CPUs, 8,170,135,552 bytes RAM); Compose 5.8.1. Host Node.js 24.11.0; container Node.js 22.15.0.

Fresh Git clone: `make run` took 25.16 s with cached Docker layers; a no-cache image build plus sample evaluator took 81.01 s.

k6 (30 s, 4 VUs, 10 items per bulk request): single p95/p99 8.85/13.30 ms, 18.35 requests/s; bulk p95/p99 256.32/302.23 ms, 18.35 requests/s (183.47 items/s). Aggregate 36.69 requests/s, 0% errors, 100% checks passed. This reflects the configured load, not maximum capacity.

Host benchmark, 4 workers:

| Items | Sequential | Workers |
|---|---|---|
| 128 | 57.94 ms | 286.64 ms |
| 256 | 123.46 ms | 274.99 ms |
| 1,000 | 316.03 ms | 396.71 ms |

Workers were slower at every size. A 1,000-item CPU profile showed worker/module startup and waiting, alongside date parsing and Decimal.js arithmetic. Startup and coordination costs were not recovered at these sizes.

## 7. Trade-Off Analysis & Scalability Limits

Decimal precision and per-item error isolation are favoured over minimum CPU time. At 10x load, expected bottlenecks are worker startup for bulk requests and CPU-bound date parsing and Decimal.js pricing. Proposed remediation, not yet implemented: a persistent warm worker pool, chunked dispatch, a sequential path for small batches, reused schedules, and multiple stateless API replicas behind a load balancer. Each change should be benchmarked before adoption.

## 8. AI Assistance Audit Log

Tools: Claude (planning and review), GitHub Copilot and Codex (implementation and audit).

Error 1, container build: the AI-assisted Dockerfile installed dependencies twice and carried unnecessary test dependencies into the production build. Diagnosis: on a fresh clone, `make run` took 188.31 s and a no-cache build plus evaluator took 260.82 s, exceeding the 3-minute limit. Fix: a lean, separately locked production build. After the fix, the fresh-clone no-cache run took 81.01 s.

Error 2, dependency choice: setup initially used Vitest 3.2.4; the original `npm audit` output reported 3 vulnerabilities (1 moderate, 2 critical) in Vitest packages. The project now uses 5.1.2 and audits with 0 vulnerabilities. The upgrade predates committed history, so Git does not show 3.2.4.