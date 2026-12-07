import type { DatabaseConnectionState } from "@skillsphere/shared-types";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const READY_STATE_MAP: Record<number, DatabaseConnectionState> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

let listenersAttached = false;

function attachConnectionListeners(): void {
  if (listenersAttached) {
    return;
  }
  listenersAttached = true;

  mongoose.connection.on("connected", () => {
    logger.info(
      { dbName: mongoose.connection.name || env.MONGODB_DB_NAME },
      "MongoDB connection established",
    );
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn(
      { dbName: mongoose.connection.name || env.MONGODB_DB_NAME },
      "MongoDB disconnected",
    );
  });

  mongoose.connection.on("error", (error: Error) => {
    logger.error(
      { err: error.message, dbName: mongoose.connection.name || env.MONGODB_DB_NAME },
      "MongoDB connection error",
    );
  });
}

export function getDatabaseConnectionState(): DatabaseConnectionState {
  return READY_STATE_MAP[mongoose.connection.readyState] ?? "disconnected";
}

export async function connectToDatabase(
  uri = env.MONGODB_URI,
  dbName = env.MONGODB_DB_NAME,
): Promise<boolean> {
  if (!uri) {
    logger.warn(
      "MONGODB_URI is not configured; starting API without an active database connection",
    );
    return false;
  }

  attachConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  try {
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 5_000,
      socketTimeoutMS: 45_000,
    });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown MongoDB connection error";
    logger.error({ err: message, dbName: env.MONGODB_DB_NAME }, "Failed to connect to MongoDB");
    return false;
  }
}

export async function disconnectFromDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }
  await mongoose.disconnect();
  logger.info("MongoDB connection closed gracefully");
}

export interface DatabasePingResult {
  connected: boolean;
  connectionState: DatabaseConnectionState;
  latencyMs: number | null;
  databaseName: string;
  details?: string;
}

export async function checkDatabaseHealth(): Promise<DatabasePingResult> {
  const connectionState = getDatabaseConnectionState();
  const databaseName = mongoose.connection.name || env.MONGODB_DB_NAME;

  if (!env.MONGODB_URI) {
    return {
      connected: false,
      connectionState,
      latencyMs: null,
      databaseName,
      details: "MONGODB_URI is not configured",
    };
  }

  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return {
      connected: false,
      connectionState,
      latencyMs: null,
      databaseName,
      details: `Database is currently ${connectionState}`,
    };
  }

  const startedAt = performance.now();
  try {
    await mongoose.connection.db.admin().ping();
    const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
    return {
      connected: true,
      connectionState: "connected",
      latencyMs,
      databaseName,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database ping failed";
    return {
      connected: false,
      connectionState: getDatabaseConnectionState(),
      latencyMs: null,
      databaseName,
      details: message,
    };
  }
}
