import mongoose from "mongoose";

const DEFAULT_TIMEOUT_MS = 5_000;

export interface DatabaseConnectionOptions {
  /** Defaults to the MONGODB_URI environment variable. */
  readonly uri?: string;
  /** Defaults to MONGODB_TIMEOUT_MS, then 5000 milliseconds. */
  readonly timeoutMs?: number;
}

let activeConnection: { readonly uri: string; readonly promise: Promise<typeof mongoose> } | undefined;
let connectedUri: string | undefined;

function getTimeoutMs(override?: number): number {
  const configured = override ?? process.env.MONGODB_TIMEOUT_MS;
  if (configured === undefined) return DEFAULT_TIMEOUT_MS;

  const timeoutMs = typeof configured === "number" ? configured : Number(configured);
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new Error("MONGODB_TIMEOUT_MS must be a positive integer number of milliseconds");
  }
  return timeoutMs;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Connects to the configured MongoDB URI with bounded selection and socket timeouts. */
export async function connectToDatabase(
  options: DatabaseConnectionOptions = {},
): Promise<typeof mongoose> {
  const uri = (options.uri ?? process.env.MONGODB_URI)?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required; set it in the environment before connecting");
  }
  const timeoutMs = getTimeoutMs(options.timeoutMs);

  if (mongoose.connection.readyState === 1) {
    if (connectedUri === undefined || connectedUri === uri) return mongoose;
    throw new Error("Mongoose is already connected to another URI; disconnect before reconnecting");
  }

  if (activeConnection !== undefined) {
    if (activeConnection.uri !== uri) {
      throw new Error("A MongoDB connection to another URI is already in progress");
    }
    return activeConnection.promise;
  }

  const connectionPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: timeoutMs,
      connectTimeoutMS: timeoutMs,
    })
    .then((connection) => {
      connectedUri = uri;
      return connection;
    })
    .catch((error: unknown) => {
      connectedUri = undefined;
      throw new Error(`MongoDB connection failed: ${errorMessage(error)}`, { cause: error });
    })
    .finally(() => {
      if (activeConnection?.promise === connectionPromise) activeConnection = undefined;
    });

  activeConnection = { uri, promise: connectionPromise };
  return connectionPromise;
}

/** Closes the default Mongoose connection, waiting for an in-flight connect attempt first. */
export async function disconnectFromDatabase(): Promise<void> {
  if (activeConnection !== undefined) {
    await activeConnection.promise.catch(() => undefined);
  }
  if (mongoose.connection.readyState === 0) {
    connectedUri = undefined;
    return;
  }

  try {
    await mongoose.disconnect();
    connectedUri = undefined;
  } catch (error: unknown) {
    throw new Error(`MongoDB disconnection failed: ${errorMessage(error)}`, { cause: error });
  }
}
