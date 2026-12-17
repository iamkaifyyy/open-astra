import express from "express";
import cors from "cors";
import { errorMiddleware } from "./middleware/error.middleware";
import { createOrganizationsRouter } from "./routes/organizations.router";
import { createPassportsRouter } from "./routes/passports.router";
import { createPermalinksRouter } from "./routes/permalinks.router";
import { createStatusRouter } from "./routes/status.router";
import { createTemplatesRouter } from "./routes/templates.router";

export interface CreateAppOptions {
  corsOrigin?: string;
}

/** Creates the configured Express 5 application (no auth). */
export function createApp({ corsOrigin }: CreateAppOptions = {}) {
  const app = express();

  app.use(
    cors({
      origin: corsOrigin || ["http://localhost:3002", "http://localhost:3000"],
      credentials: true,
    }),
  );

  app.use(express.json({ limit: "10mb" }));

  app.use("/api/v1", createStatusRouter());
  app.use("/api/v1", createOrganizationsRouter());
  app.use("/api/v1", createPassportsRouter());
  app.use("/api/v1", createTemplatesRouter());
  app.use("/api/v1", createPermalinksRouter());

  app.use(errorMiddleware);

  return app;
}
