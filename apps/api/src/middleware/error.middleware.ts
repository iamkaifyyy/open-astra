import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValueError,
} from "@open-astra/exception/errors";
import { NotFoundInDatabaseException } from "@open-astra/exception/service-exceptions";

/** Centralized Express error handler mapping domain and validation errors to HTTP status codes. */
export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "ValidationError",
      message: "Request validation failed",
      issues: err.issues,
    });
    return;
  }

  if (err instanceof ValueError) {
    res.status(400).json({ error: "ValueError", message: err.message });
    return;
  }

  if (err instanceof UnauthorizedError) {
    res.status(401).json({ error: "Unauthorized", message: err.message });
    return;
  }

  if (err instanceof ForbiddenError) {
    res.status(403).json({ error: "Forbidden", message: err.message });
    return;
  }

  if (err instanceof NotFoundError || err instanceof NotFoundInDatabaseException) {
    res.status(404).json({ error: "NotFound", message: err.message });
    return;
  }

  if (err instanceof ConflictError) {
    res.status(409).json({ error: "Conflict", message: err.message });
    return;
  }

  const message = err instanceof Error ? err.message : "Internal server error";
  console.error("[api] Unhandled error:", err);
  res.status(500).json({ error: "InternalServerError", message });
}
