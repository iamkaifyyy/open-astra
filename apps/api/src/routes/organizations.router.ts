import { randomUUID } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { ValueError } from "@open-astra/exception/errors";

const CreateOrganizationSchema = z.object({
  name: z.string().min(2).max(120),
});

export function createOrganizationsRouter(): Router {
  const router = Router();

  router.get("/organizations", async (_req, res) => {
    const db = mongoose.connection.db;
    if (!db) throw new Error("Database not connected");

    const orgs = await db.collection("organization").find({}).sort({ createdAt: -1 }).toArray();
    const result = orgs.map((o) => ({
      id: (o.id as string) ?? String(o._id),
      name: o.name as string,
      slug: (o.slug as string) ?? String(o._id),
      createdAt: o.createdAt,
    }));

    res.json({ result });
  });

  router.post("/organizations", async (req, res) => {
    const db = mongoose.connection.db;
    if (!db) throw new Error("Database not connected");

    const parsed = CreateOrganizationSchema.parse(req.body);
    const id = randomUUID();
    const now = new Date();

    if (!parsed.name.trim()) {
      throw new ValueError("Organization name cannot be empty");
    }

    await db.collection("organization").insertOne({
      _id: id as never,
      id,
      name: parsed.name.trim(),
      slug: id,
      createdAt: now,
    });

    res.status(201).json({ id, name: parsed.name.trim(), slug: id, createdAt: now });
  });

  return router;
}
