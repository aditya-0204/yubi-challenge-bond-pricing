import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectToDatabase, disconnectFromDatabase } from "../src/server/config/db.js";

describe("MongoDB connection with mongodb-memory-server", () => {
  let server: MongoMemoryServer;
  const originalUri = process.env.MONGODB_URI;

  beforeAll(async () => {
    server = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
  }, 1_800_000);

  afterEach(async () => {
    await disconnectFromDatabase();
    if (originalUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = originalUri;
  });

  afterAll(async () => {
    await disconnectFromDatabase();
    if (server !== undefined) await server.stop();
  });

  it("connects using MONGODB_URI and disconnects cleanly", async () => {
    process.env.MONGODB_URI = server.getUri("yubi_test");

    await expect(connectToDatabase({ timeoutMs: 5_000 })).resolves.toBe(mongoose);
    expect(mongoose.connection.readyState).toBe(1);

    await disconnectFromDatabase();
    expect(mongoose.connection.readyState).toBe(0);
  });

});

describe("MongoDB connection configuration and failures", () => {
  afterEach(async () => {
    await disconnectFromDatabase();
  });

  it("reports a clear error when the URI is missing", async () => {
    const originalUri = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    try {
      await expect(connectToDatabase()).rejects.toThrow(/MONGODB_URI is required/);
    } finally {
      if (originalUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = originalUri;
    }
  });

  it("times out with a clear error for an unreachable database", async () => {
    await expect(connectToDatabase({
      uri: "mongodb://127.0.0.1:1/unreachable",
      timeoutMs: 150,
    })).rejects.toThrow(/MongoDB connection failed/);
  });

  it("rejects invalid timeout configuration before attempting to connect", async () => {
    await expect(connectToDatabase({ uri: "mongodb://127.0.0.1:27017/test", timeoutMs: 0 }))
      .rejects.toThrow(/MONGODB_TIMEOUT_MS must be a positive integer/);
  });
});
