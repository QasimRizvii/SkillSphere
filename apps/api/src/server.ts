import http from "node:http";
import { createAppWithRealtime } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectToDatabase, disconnectFromDatabase } from "./database/mongo.js";

async function bootstrap(): Promise<void> {
  const { app, attachRealtime } = createAppWithRealtime();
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

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "Shutdown signal received; closing HTTP server and database");
    server.close(async (closeError) => {
      if (closeError) {
        logger.error({ err: closeError.message }, "Error closing HTTP server");
        process.exit(1);
      }

      try {
        await disconnectFromDatabase();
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
