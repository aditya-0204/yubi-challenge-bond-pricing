# Submission Header: Problem 1 - High-Precision Bond Pricing Engine

Candidate Name: [Candidate Name]
Institution & Roll Identifier: [Institution | Roll Number]
GitHub Repository Link: https://github.com/aditya-0204/yubi-challenge-bond-pricing
Target Commit Hash: f955aecb0ccf27dcd01903751cf4013ea77fd25b

## 1. Problem Definition

Build a deterministic bond-pricing system that accepts bond terms and market yields, generates contractual cash flows, and reports price and risk measures. It must handle day-count conventions, market curves, credit spreads, and price elasticity without fixed pricing lookups.

## 2. Solution Approach with usecase

A user enters bond terms and either a yield or a market curve with credit spread. The API validates the request, prices cash flows, and returns price, risk metrics, and payment schedule; the React client displays the results. Bulk requests return ordered per-item results. Decimal.js preserves calculation precision; this is preferred to binary floating-point for financial arithmetic.

## 3. User Interface Design

The React interface accepts bond and market inputs and displays formatted price/risk cards and a cash-flow table. API decimal strings retain full precision; the cards format values for display.

## 4. System Architecture & Technical Approach

Express routes share Zod request/response contracts with the client. Services generate schedules and calculate day counts, prices, yield, risk, and midpoint arc elasticity. Curve yields use piecewise-linear tenor interpolation with flat endpoint extrapolation; the supplied credit spread is added to the interpolated yield. Coupon dates are generated backward. The engine supports 30/360 Bond Basis, 30E/360, ACT/360, ACT/365F, and ACT/ACT ICMA. Payment dates default to unadjusted; following moves forward, modified following moves forward unless that crosses month-end (then preceding), and preceding moves backward. Weekends and an optional request-supplied holiday list determine business days. Accrual remains on unadjusted contractual dates; discounting uses adjusted payment dates. MongoDB persistence is optional for pricing results.

## 5. Invariants, Concurrency & Edge Conditions

Schemas reject invalid dates, non-finite values, and invalid terms. Pricing uses decimal strings; bulk results preserve request order and isolate item failures. Worker/sequential results matched exactly at each tested batch size. `make test` passed 16 test files and 75 tests on 2026-12-04. Tests cover business-day conventions, holidays, month ends, schedule boundaries, curve-plus-spread pricing, API validation, and risk/elasticity. Stub periods are unsupported and rejected. Holidays are request-supplied; no external market calendar is included.

## 6. Empirical Benchmarks & Performance Metrics

Environment: Windows 11 Home Single Language 64-bit (10.0.26300); Intel Core i7-1165G7, 4 cores/8 logical processors; host RAM 16,464,220 KB (about 15.7 GiB). Docker Engine 29.10.1, Linux x86_64, 8 CPUs and 8,170,135,552 bytes RAM; Docker Compose 5.8.1. Host Node.js 24.11.0; app container Node.js 22.15.0.

`make run` previously completed in 13.46 s with cached Docker layers. From a fresh Git clone, `make run` completed in 25.16 s with cached Docker layers; a no-cache image build plus sample evaluator completed in 81.01 s. Both fresh-clone runs succeeded. k6 ran for 30 s with 4 VUs and 10 items per bulk request: single p95/p99 8.85/13.30 ms, 18.35 requests/s, 0% error; bulk p95/p99 256.32/302.23 ms, 18.35 requests/s (183.47 items/s), 0% error. Aggregate HTTP throughput was 36.69 requests/s; checks passed at 100%.

Worker benchmark (4 workers; host Node.js): 128 items, sequential 57.94 ms vs worker 286.64 ms; 256, 123.46 vs 274.99 ms; 1,000, 316.03 vs 396.71 ms. Results matched exactly. Workers were slower in all runs. A 1,000-item CPU profile sampled main-thread worker/module waiting (`makeSyncRequest`, `waitForWorker`) and worker module loading plus `parseDate` and Decimal.js arithmetic. The observed startup/coordination cost is not amortized by this workload.

## 7. Trade-Off Analysis & Scalability Limits

Decimal arithmetic and per-item error isolation favor correctness over minimum CPU cost. The measured worker pool did not improve these batch sizes; worker creation and initialization add overhead. At 10x throughput, profiling indicates date parsing and Decimal.js pricing are CPU work to investigate. A persistent worker pool with warm workers and prevalidated/reused schedule inputs is a candidate remediation; benchmark it against the current implementation before adopting it.

## 8. AI Assistance Audit Log

AI tool reported by candidate: Codex. The Vitest claim was checked against current and historical committed manifests and lockfiles: both show version 5.1.2. `npm audit` on 2026-12-04 reported zero vulnerabilities. The original audit output was not supplied, and history contains no 3.2.4 pin; therefore the alleged AI error, vulnerability counts, diagnosis, and upgrade are unverified and are not claimed. See AI_NOTES.md.
