import { readFile } from "node:fs/promises";

const apiUrl = process.env.API_URL ?? "http://127.0.0.1:3000";
const sampleUrl = new URL("../samples/pricing-request.json", import.meta.url);
const sample = JSON.parse(await readFile(sampleUrl, "utf8"));

const response = await fetch(`${apiUrl}/api/price`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(sample),
  signal: AbortSignal.timeout(20_000),
});
const result = await response.json();

if (!response.ok) {
  throw new Error(`Sample pricing request failed (${response.status}): ${JSON.stringify(result)}`);
}

console.log("Sample pricing result:");
console.log(JSON.stringify(result, null, 2));
