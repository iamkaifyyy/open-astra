import mongoose from "mongoose";
import type { Env } from "@open-astra/env/schema";

/** Connects Mongoose to the configured MongoDB instance (replica-set URI or host/port). */
export async function connectMongo(env: Env): Promise<typeof mongoose> {
  if (env.OPEN_ASTRA_MONGODB_URI) {
    return mongoose.connect(env.OPEN_ASTRA_MONGODB_URI);
  }

  const host = env.OPEN_ASTRA_MONGODB_HOST || "127.0.0.1";
  const port = env.OPEN_ASTRA_MONGODB_PORT || 27017;
  return mongoose.connect(`mongodb://${host}:${port}/`, {
    directConnection: host === "localhost" || host === "127.0.0.1",
    user: env.OPEN_ASTRA_MONGODB_USER,
    pass: env.OPEN_ASTRA_MONGODB_PASSWORD,
    dbName: env.OPEN_ASTRA_MONGODB_DATABASE,
  });
}
