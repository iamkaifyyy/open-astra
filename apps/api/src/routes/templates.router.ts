import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationDtoSchema,
  type DigitalProductDocumentStatusDtoType,
} from "../lib/dto";
import { NotFoundError } from "@open-astra/exception/errors";
import { TemplateModel } from "../models/documents";
import { resolveNextDocumentStatus } from "../utils/status-transition";

const CreateTemplateInputSchema = z.object({
  idShort: z.string().min(1).max(120),
  description: z.string().max(1000).optional(),
});

function formatTemplate(doc: Record<string, any>) {
  const shell = doc.environment?.assetAdministrationShells?.[0];
  return {
    id: String(doc._id),
    organizationId: doc.organizationId,
    idShort: shell?.idShort ?? "Template",
    environment: doc.environment,
    status: doc.lastStatusChange?.status ?? DigitalProductDocumentStatusDto.Draft,
    lastStatusChange: doc.lastStatusChange,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function createTemplatesRouter(): Router {
  const router = Router();

  router.get("/organizations/:orgId/templates", async (req, res) => {
    const docs = await TemplateModel.find({ organizationId: req.params.orgId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ result: docs.map(formatTemplate) });
  });

  router.post("/organizations/:orgId/templates", async (req, res) => {
    const input = CreateTemplateInputSchema.parse(req.body);
    const now = new Date();
    const templateId = randomUUID();
    const shellId = randomUUID();

    const created = await TemplateModel.create({
      _id: templateId,
      organizationId: req.params.orgId,
      environment: {
        assetAdministrationShells: [
          {
            id: shellId,
            idShort: input.idShort.trim(),
            modelType: "AssetAdministrationShell",
            description: input.description ? [{ language: "en", text: input.description }] : [],
            submodels: [],
          },
        ],
        submodels: [],
      },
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

  router.patch("/organizations/:orgId/templates/:templateId/status", async (req, res) => {
    const parsed = DigitalProductDocumentStatusModificationDtoSchema.parse(req.body);
    const doc = await TemplateModel.findOne({
      _id: req.params.templateId,
      organizationId: req.params.orgId,
    });
    if (!doc) {
      throw new NotFoundError("Template not found");
    }

    const nextStatus = resolveNextDocumentStatus(
      doc.lastStatusChange?.status as DigitalProductDocumentStatusDtoType | undefined,
      parsed.method,
    );
    const now = new Date();
    doc.lastStatusChange = {
      status: nextStatus,
      changedAt: now,
      changedByUserId: "system",
    };
    doc.updatedAt = now;
    await doc.save();

    res.json(formatTemplate(doc.toObject()));
  });

  return router;
}
