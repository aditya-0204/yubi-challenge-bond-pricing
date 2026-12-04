import { resolve } from "node:path";
import { createApp } from "./app.js";
import { connectToDatabase, disconnectFromDatabase } from "./config/db.js";

const app = createApp({ staticRoot: resolve(process.cwd(), "dist/client") });
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

async function start(): Promise<void> {
  await connectToDatabase();
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`Bond pricing API listening on port ${port}`);
  });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close((error) => {
      void disconnectFromDatabase().then(() => {
        if (error !== undefined) {
          console.error("HTTP server shutdown failed", error);
          process.exitCode = 1;
        }
      }).catch((disconnectError: unknown) => {
        console.error("MongoDB shutdown failed", disconnectError);
        process.exitCode = 1;
      });
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

void start().catch((error: unknown) => {
  console.error("Bond pricing API failed to start", error);
  process.exitCode = 1;
});
