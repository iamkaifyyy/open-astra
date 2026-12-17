import { randomUUID } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { NotFoundError, ValueError } from "@open-astra/exception/errors";
import { PassportModel, PermalinkModel, TemplateModel } from "../models/documents";
import { createPassportsRouter } from "./passports.router";
import { createPermalinksRouter } from "./permalinks.router";
import { createTemplatesRouter } from "./templates.router";

const OrganizationInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
});

function formatOrganization(org: Record<string, any>) {
  return {
    id: (org.id as string) ?? String(org._id),
    name: org.name as string,
    slug: (org.slug as string) ?? String(org._id),
    createdAt: org.createdAt,
    updatedAt: org.updatedAt ?? org.createdAt,
  };
}

function getDbOrThrow() {
  const db = mongoose.connection.db;
  if (!db) throw new Error("Database not connected");
  return db;
}

export function createOrganizationsRouter(): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const db = getDbOrThrow();
    const orgs = await db.collection("organization").find({}).sort({ createdAt: -1 }).toArray();
    res.json({ result: orgs.map(formatOrganization) });
  });

  router.get("/:orgId", async (req, res) => {
    const db = getDbOrThrow();
    const org = await db
      .collection("organization")
      .findOne({ $or: [{ id: req.params.orgId }, { _id: req.params.orgId as never }] });
    if (!org) {
      throw new NotFoundError("Organization not found");
    }
    res.json(formatOrganization(org));
  });

  router.post("/", async (req, res) => {
    const db = getDbOrThrow();
    const parsed = OrganizationInputSchema.parse(req.body);
    if (!parsed.name) {
      throw new ValueError("Organization name cannot be empty");
    }

    const id = randomUUID();
    const now = new Date();
    const doc = {
      _id: id as never,
      id,
      name: parsed.name,
      slug: id,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection("organization").insertOne(doc);
    res.status(201).json(formatOrganization(doc));
  });

  router.patch("/:orgId", async (req, res) => {
    const db = getDbOrThrow();
    const parsed = OrganizationInputSchema.parse(req.body);
    const now = new Date();

    const updated = await db.collection("organization").findOneAndUpdate(
      { $or: [{ id: req.params.orgId }, { _id: req.params.orgId as never }] },
      { $set: { name: parsed.name, updatedAt: now } },
      { returnDocument: "after" },
    );

    if (!updated) {
      throw new NotFoundError("Organization not found");
    }
    res.json(formatOrganization(updated));
  });

  router.delete("/:orgId", async (req, res) => {
    const db = getDbOrThrow();
    const orgId = req.params.orgId;
    const deleted = await db
      .collection("organization")
      .findOneAndDelete({ $or: [{ id: orgId }, { _id: orgId as never }] });

    if (!deleted) {
      throw new NotFoundError("Organization not found");
    }

    await Promise.all([
      PassportModel.deleteMany({ organizationId: orgId }),
      TemplateModel.deleteMany({ organizationId: orgId }),
      PermalinkModel.deleteMany({ organizationId: orgId }),
    ]);

    res.status(204).end();
  });

  // Nested organization resource routers
  router.use("/:orgId/passports", createPassportsRouter());
  router.use("/:orgId/templates", createTemplatesRouter());
  router.use("/:orgId/permalinks", createPermalinksRouter());

  return router;
}
