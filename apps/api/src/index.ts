import process from "node:process";
import { createApp } from "./app";
import { connectMongo } from "./config/db";
import { getEnv, getExpressPort } from "./config/env";

async function bootstrap() {
  const env = getEnv();
  const mongoose = await connectMongo(env);

  const app = createApp({
    corsOrigin: process.env.OPEN_ASTRA_WEB_URL || "http://localhost:3002",
  });

  const port = getExpressPort();
  const server = app.listen(port, "127.0.0.1", () => {
    console.log(`[api] Express 5 server listening on http://127.0.0.1:${port}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootstrap().catch((err) => {
  console.error("[api] Failed to start Express server:", err);
  process.exit(1);
});
