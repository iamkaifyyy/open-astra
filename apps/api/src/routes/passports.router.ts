import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationDtoSchema,
  PermalinkKind,
  type DigitalProductDocumentStatusDtoType,
} from "../lib/dto";
import { NotFoundError } from "@open-astra/exception/errors";
import { PassportModel, PermalinkModel, TemplateModel } from "../models/documents";
import { resolveNextDocumentStatus } from "../utils/status-transition";

const CreatePassportInputSchema = z.object({
  idShort: z.string().min(1).max(120).optional(),
  templateId: z.string().nullable().optional(),
  description: z.string().max(1000).optional(),
  submodels: z.array(z.record(z.string(), z.unknown())).optional(),
});

function formatPassport(doc: Record<string, any>) {
  const shell = doc.environment?.assetAdministrationShells?.[0];
  return {
    id: String(doc._id),
    organizationId: doc.organizationId,
    templateId: doc.templateId ?? null,
    idShort: shell?.idShort ?? "Passport",
    environment: doc.environment,
    status: doc.lastStatusChange?.status ?? DigitalProductDocumentStatusDto.Draft,
    lastStatusChange: doc.lastStatusChange,
    editingMode: doc.editingMode ?? "Full",
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function createPassportsRouter(): Router {
  const router = Router();

  router.get("/organizations/:orgId/passports", async (req, res) => {
    const docs = await PassportModel.find({ organizationId: req.params.orgId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ result: docs.map(formatPassport) });
  });

  router.get("/organizations/:orgId/passports/:passportId", async (req, res) => {
    const doc = await PassportModel.findOne({
      _id: req.params.passportId,
      organizationId: req.params.orgId,
    }).lean();
    if (!doc) {
      throw new NotFoundError("Passport not found");
    }
    res.json(formatPassport(doc));
  });

  router.post("/organizations/:orgId/passports", async (req, res) => {
    const input = CreatePassportInputSchema.parse(req.body ?? {});
    const now = new Date();
    const passportId = randomUUID();
    const shellId = randomUUID();

    let baseEnvironment: Record<string, unknown> = {
      assetAdministrationShells: [
        {
          id: shellId,
          idShort: input.idShort?.trim() || "ProductPassport",
          modelType: "AssetAdministrationShell",
          description: input.description ? [{ language: "en", text: input.description }] : [],
          submodels: [],
        },
      ],
      submodels: input.submodels ?? [],
    };

    if (input.templateId) {
      const template = await TemplateModel.findOne({
        _id: input.templateId,
        organizationId: req.params.orgId,
      }).lean();
      if (!template) {
        throw new NotFoundError("Template not found");
      }
      baseEnvironment = structuredClone(template.environment);
    }

    const created = await PassportModel.create({
      _id: passportId,
      templateId: input.templateId ?? null,
      organizationId: req.params.orgId,
      environment: baseEnvironment,
      lastStatusChange: {
        status: DigitalProductDocumentStatusDto.Draft,
        changedAt: now,
        changedByUserId: "system",
      },
      createdAt: now,
      updatedAt: now,
    });

    const permalinkId = randomUUID();
    await PermalinkModel.create({
      _id: permalinkId,
      passportId,
      organizationId: req.params.orgId,
      slug: null,
      kind: PermalinkKind.OPEN_ASTRA,
      isOfficial: true,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json(formatPassport(created.toObject()));
  });

  router.patch("/organizations/:orgId/passports/:passportId/status", async (req, res) => {
    const parsed = DigitalProductDocumentStatusModificationDtoSchema.parse(req.body);
    const doc = await PassportModel.findOne({
      _id: req.params.passportId,
      organizationId: req.params.orgId,
    });
    if (!doc) {
      throw new NotFoundError("Passport not found");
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

    res.json(formatPassport(doc.toObject()));
  });

  router.delete("/organizations/:orgId/passports/:passportId", async (req, res) => {
    const deleted = await PassportModel.findOneAndDelete({
      _id: req.params.passportId,
      organizationId: req.params.orgId,
    });
    if (!deleted) {
      throw new NotFoundError("Passport not found");
    }
    await PermalinkModel.deleteMany({ passportId: req.params.passportId });
    res.status(204).end();
  });

  return router;
}
