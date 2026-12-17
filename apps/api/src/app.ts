import express from "express";
import cors from "cors";
import { errorMiddleware } from "./middleware/error.middleware";
import { createOrganizationsRouter } from "./routes/organizations.router";
import { createPublicPermalinksRouter } from "./routes/permalinks.router";
import { createStatusRouter } from "./routes/status.router";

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

  const apiInfo = (_req: express.Request, res: express.Response) => {
    res.json({
      service: "open-astra-api",
      version: "v1",
      endpoints: {
        status: "/api/v1/status",
        health: "/api/v1/health",
        organizations: "/api/v1/organizations",
        passports: "/api/v1/organizations/:orgId/passports",
        templates: "/api/v1/organizations/:orgId/templates",
        permalinks: "/api/v1/organizations/:orgId/permalinks",
        publicPassport: "/api/v1/p/:permalink",
      },
    });
  };

  app.get("/", apiInfo);
  app.get("/api/v1", apiInfo);

  app.use("/api/v1", createStatusRouter());
  app.use("/api/v1/organizations", createOrganizationsRouter());
  app.use("/api/v1", createPublicPermalinksRouter());

  app.use((req, res) => {
    res.status(404).json({
      error: "NotFound",
      message: `Route ${req.method} ${req.originalUrl} not found`,
    });
  });

  app.use(errorMiddleware);

  return app;
}
