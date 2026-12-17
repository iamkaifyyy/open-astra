import { Router } from "express";
import mongoose from "mongoose";
import { StatusDtoSchema } from "../lib/dto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkg = require("../../package.json") as { version: string };

export function createStatusRouter(): Router {
  const router = Router();

  router.get("/status", (_req, res) => {
    const payload = StatusDtoSchema.parse({ version: pkg.version });
    res.json(payload);
  });

  router.get("/health", (_req, res) => {
    const readyState = mongoose.connection.readyState;
    res.json({
      ok: readyState === 1,
      dbState: readyState,
      uptimeSeconds: Math.floor(process.uptime()),
      runtime: "node-express",
    });
  });

  return router;
}
