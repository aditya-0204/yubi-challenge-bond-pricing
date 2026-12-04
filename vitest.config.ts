import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

// Keep MongoDB test binaries isolated from a potentially stale or incomplete user cache.
process.env.MONGOMS_DOWNLOAD_DIR ??= resolve(process.cwd(), ".mongodb-binaries");

export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
