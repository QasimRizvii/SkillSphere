import http from "node:http";
import { createAppWithRealtime } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectToDatabase, disconnectFromDatabase } from "./database/mongo.js";

async function bootstrap(): Promise<void> {
  const { app, attachRealtime, realtimeGateway } = createAppWithRealtime();
  const server = http.createServer(app);
  attachRealtime(server);

  await connectToDatabase();

  server.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        apiUrl: env.API_URL,
        aiServiceUrl: env.AI_SERVICE_URL,
      },
      "SkillSphere AI API server listening",
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info(
      { signal },
      "Shutdown signal received; closing Socket.IO, HTTP server, and database",
    );

    const forceExitTimer = setTimeout(() => {
      logger.error("Forced exit after shutdown timeout");
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    try {
      await realtimeGateway.close();
    } catch (rtError) {
      const message = rtError instanceof Error ? rtError.message : "Socket.IO shutdown error";
      logger.error({ err: message }, "Error closing Socket.IO gateway");
    }

    server.close(async (closeError) => {
      if (closeError) {
        logger.error({ err: closeError.message }, "Error closing HTTP server");
        process.exit(1);
      }

      try {
        await disconnectFromDatabase();
        clearTimeout(forceExitTimer);
        process.exit(0);
      } catch (dbError) {
        const message = dbError instanceof Error ? dbError.message : "Database shutdown error";
        logger.error({ err: message }, "Error disconnecting database during shutdown");
        process.exit(1);
      }
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void bootstrap();
