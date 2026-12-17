import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationDtoSchema,
} from "../lib/dto";
import { NotFoundError } from "@open-astra/exception/errors";
import { TemplateModel } from "../models/documents";
import {
  applyEnvironmentUpdates,
  buildInitialEnvironment,
  formatDigitalDocument,
  transitionDocumentStatus,
} from "../utils/document-helpers";

const CreateTemplateInputSchema = z.object({
  idShort: z.string().trim().min(1).max(120),
  description: z.string().max(1000).optional(),
  submodels: z.array(z.record(z.string(), z.unknown())).optional(),
  environment: z.record(z.string(), z.unknown()).optional(),
});

const UpdateTemplateInputSchema = z
  .object({
    idShort: z.string().trim().min(1).max(120).optional(),
    description: z.string().max(1000).optional(),
    submodels: z.array(z.record(z.string(), z.unknown())).optional(),
    environment: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

function formatTemplate(doc: Record<string, any>) {
  return formatDigitalDocument(doc, "Template");
}

export function createTemplatesRouter(): Router {
  const router = Router({ mergeParams: true });

  router.get("/", async (req, res) => {
    const { orgId } = req.params as { orgId: string };
    const statusFilter = typeof req.query.status === "string" ? req.query.status : undefined;
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const filter: Record<string, unknown> = { organizationId: orgId };
    if (statusFilter) {
      filter["lastStatusChange.status"] = statusFilter;
    }

    const docs = await TemplateModel.find(filter).sort({ createdAt: -1 }).lean();
    const formatted = docs.map(formatTemplate);
    const result = search
      ? formatted.filter((item) => item.idShort.toLowerCase().includes(search))
      : formatted;

    res.json({ result });
  });

  router.get("/:templateId", async (req, res) => {
    const { orgId, templateId } = req.params as { orgId: string; templateId: string };
    const doc = await TemplateModel.findOne({ _id: templateId, organizationId: orgId }).lean();
    if (!doc) {
      throw new NotFoundError("Template not found");
    }
    res.json(formatTemplate(doc));
  });

  router.post("/", async (req, res) => {
    const { orgId } = req.params as { orgId: string };
    const input = CreateTemplateInputSchema.parse(req.body ?? {});
    const now = new Date();
    const templateId = randomUUID();

    const created = await TemplateModel.create({
      _id: templateId,
      organizationId: orgId,
      environment: buildInitialEnvironment({
        idShort: input.idShort,
        description: input.description,
        submodels: input.submodels,
        environment: input.environment,
      }),
      lastStatusChange: {
        status: DigitalProductDocumentStatusDto.Draft,
        changedAt: now,
        changedByUserId: "system",
      },
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json(formatTemplate(created.toObject()));
  });

  router.patch("/:templateId", async (req, res) => {
    const { orgId, templateId } = req.params as { orgId: string; templateId: string };
    const input = UpdateTemplateInputSchema.parse(req.body ?? {});
    const doc = await TemplateModel.findOne({ _id: templateId, organizationId: orgId });
    if (!doc) {
      throw new NotFoundError("Template not found");
    }

    doc.environment = applyEnvironmentUpdates(doc.environment as Record<string, any>, input);
    doc.markModified("environment");
    doc.updatedAt = new Date();
    await doc.save();

    res.json(formatTemplate(doc.toObject()));
  });

  router.patch("/:templateId/status", async (req, res) => {
    const { orgId, templateId } = req.params as { orgId: string; templateId: string };
    const parsed = DigitalProductDocumentStatusModificationDtoSchema.parse(req.body);
    const doc = await TemplateModel.findOne({ _id: templateId, organizationId: orgId });
    if (!doc) {
      throw new NotFoundError("Template not found");
    }

    transitionDocumentStatus(doc, parsed.method);
    await doc.save();

    res.json(formatTemplate(doc.toObject()));
  });

  router.delete("/:templateId", async (req, res) => {
    const { orgId, templateId } = req.params as { orgId: string; templateId: string };
    const deleted = await TemplateModel.findOneAndDelete({
      _id: templateId,
      organizationId: orgId,
    });
    if (!deleted) {
      throw new NotFoundError("Template not found");
    }
    res.status(204).end();
  });

  return router;
}
