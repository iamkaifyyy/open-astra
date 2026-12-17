import { validateEnv, type Env } from "@open-astra/env/schema";

let cachedEnv: Env | null = null;

/** Validates and caches environment variables using the shared @open-astra/env Zod schema. */
export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = validateEnv(process.env) as Env;
  }
  return cachedEnv;
}

export function getExpressPort(): number {
  return Number(process.env.OPEN_ASTRA_EXPRESS_PORT || 4001);
}
