import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationDtoSchema,
  PermalinkKind,
} from "../lib/dto";
import { NotFoundError } from "@open-astra/exception/errors";
import { PassportModel, PermalinkModel, TemplateModel } from "../models/documents";
import {
  applyEnvironmentUpdates,
  buildInitialEnvironment,
  formatDigitalDocument,
  transitionDocumentStatus,
} from "../utils/document-helpers";

const CreatePassportInputSchema = z.object({
  idShort: z.string().trim().min(1).max(120).optional(),
  templateId: z.string().nullable().optional(),
  description: z.string().max(1000).optional(),
  submodels: z.array(z.record(z.string(), z.unknown())).optional(),
  environment: z.record(z.string(), z.unknown()).optional(),
});

const UpdatePassportInputSchema = z
  .object({
    idShort: z.string().trim().min(1).max(120).optional(),
    description: z.string().max(1000).optional(),
    submodels: z.array(z.record(z.string(), z.unknown())).optional(),
    environment: z.record(z.string(), z.unknown()).optional(),
    editingMode: z.enum(["Full", "Restricted", "ReadOnly"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

function formatPassport(doc: Record<string, any>) {
  return formatDigitalDocument(doc, "Passport", {
    templateId: doc.templateId ?? null,
    editingMode: doc.editingMode ?? "Full",
  });
}

export function createPassportsRouter(): Router {
  const router = Router({ mergeParams: true });

  router.get("/", async (req, res) => {
    const { orgId } = req.params as { orgId: string };
    const statusFilter = typeof req.query.status === "string" ? req.query.status : undefined;
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const filter: Record<string, unknown> = { organizationId: orgId };
    if (statusFilter) {
      filter["lastStatusChange.status"] = statusFilter;
    }

    const docs = await PassportModel.find(filter).sort({ createdAt: -1 }).lean();
    const formatted = docs.map(formatPassport);
    const result = search
      ? formatted.filter((item) => item.idShort.toLowerCase().includes(search))
      : formatted;

    res.json({ result });
  });

  router.get("/:passportId", async (req, res) => {
    const { orgId, passportId } = req.params as { orgId: string; passportId: string };
    const doc = await PassportModel.findOne({ _id: passportId, organizationId: orgId }).lean();
    if (!doc) {
      throw new NotFoundError("Passport not found");
    }
    res.json(formatPassport(doc));
  });

  router.get("/:passportId/permalinks", async (req, res) => {
    const { orgId, passportId } = req.params as { orgId: string; passportId: string };
    const passport = await PassportModel.findOne({ _id: passportId, organizationId: orgId }).lean();
    if (!passport) {
      throw new NotFoundError("Passport not found");
    }
    const permalinks = await PermalinkModel.find({
      organizationId: orgId,
      passportId,
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      result: permalinks.map((d) => ({
        id: String(d._id),
        passportId: d.passportId,
        organizationId: d.organizationId,
        slug: d.slug,
        kind: d.kind,
        isOfficial: d.isOfficial,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
    });
  });

  router.post("/", async (req, res) => {
    const { orgId } = req.params as { orgId: string };
    const input = CreatePassportInputSchema.parse(req.body ?? {});
    const now = new Date();
    const passportId = randomUUID();

    let baseEnvironment: Record<string, unknown>;
    if (input.templateId) {
      const template = await TemplateModel.findOne({
        _id: input.templateId,
        organizationId: orgId,
      }).lean();
      if (!template) {
        throw new NotFoundError("Template not found");
      }
      baseEnvironment = applyEnvironmentUpdates(template.environment as Record<string, any>, {
        idShort: input.idShort,
        description: input.description,
        submodels: input.submodels,
        environment: input.environment,
      });
    } else {
      baseEnvironment = buildInitialEnvironment({
        idShort: input.idShort || "ProductPassport",
        description: input.description,
        submodels: input.submodels,
        environment: input.environment,
      });
    }

    const created = await PassportModel.create({
      _id: passportId,
      templateId: input.templateId ?? null,
      organizationId: orgId,
      environment: baseEnvironment,
      lastStatusChange: {
        status: DigitalProductDocumentStatusDto.Draft,
        changedAt: now,
        changedByUserId: "system",
      },
      createdAt: now,
      updatedAt: now,
    });

    await PermalinkModel.create({
      _id: randomUUID(),
      passportId,
      organizationId: orgId,
      slug: null,
      kind: PermalinkKind.OPEN_ASTRA,
      isOfficial: true,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json(formatPassport(created.toObject()));
  });

  router.patch("/:passportId", async (req, res) => {
    const { orgId, passportId } = req.params as { orgId: string; passportId: string };
    const input = UpdatePassportInputSchema.parse(req.body ?? {});
    const doc = await PassportModel.findOne({ _id: passportId, organizationId: orgId });
    if (!doc) {
      throw new NotFoundError("Passport not found");
    }

    if (
      input.idShort !== undefined ||
      input.description !== undefined ||
      input.submodels !== undefined ||
      input.environment !== undefined
    ) {
      doc.environment = applyEnvironmentUpdates(doc.environment as Record<string, any>, input);
      doc.markModified("environment");
    }
    if (input.editingMode !== undefined) {
      doc.editingMode = input.editingMode;
    }
    doc.updatedAt = new Date();
    await doc.save();

    res.json(formatPassport(doc.toObject()));
  });

  router.patch("/:passportId/status", async (req, res) => {
    const { orgId, passportId } = req.params as { orgId: string; passportId: string };
    const parsed = DigitalProductDocumentStatusModificationDtoSchema.parse(req.body);
    const doc = await PassportModel.findOne({ _id: passportId, organizationId: orgId });
    if (!doc) {
      throw new NotFoundError("Passport not found");
    }

    transitionDocumentStatus(doc, parsed.method);
    await doc.save();

    res.json(formatPassport(doc.toObject()));
  });

  router.delete("/:passportId", async (req, res) => {
    const { orgId, passportId } = req.params as { orgId: string; passportId: string };
    const deleted = await PassportModel.findOneAndDelete({
      _id: passportId,
      organizationId: orgId,
    });
    if (!deleted) {
      throw new NotFoundError("Passport not found");
    }
    await PermalinkModel.deleteMany({ passportId, organizationId: orgId });
    res.status(204).end();
  });

  return router;
}
