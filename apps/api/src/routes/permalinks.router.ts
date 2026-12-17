import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  DigitalProductDocumentStatusDto,
  PermalinkKind,
  PermalinkSlugSchema,
} from "../lib/dto";
import { ConflictError, NotFoundError } from "@open-astra/exception/errors";
import { PassportModel, PermalinkModel } from "../models/documents";

const CreatePermalinkInputSchema = z.object({
  passportId: z.string().uuid(),
  slug: PermalinkSlugSchema.nullable().optional(),
});

export function createPermalinksRouter(): Router {
  const router = Router();

  router.get("/organizations/:orgId/permalinks", async (req, res) => {
    const docs = await PermalinkModel.find({ organizationId: req.params.orgId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      result: docs.map((d) => ({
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

  router.post("/organizations/:orgId/permalinks", async (req, res) => {
    const input = CreatePermalinkInputSchema.parse(req.body);
    const passport = await PassportModel.findOne({
      _id: input.passportId,
      organizationId: req.params.orgId,
    }).lean();
    if (!passport) {
      throw new NotFoundError("Passport not found");
    }

    if (input.slug) {
      const existingSlug = await PermalinkModel.findOne({ slug: input.slug }).lean();
      if (existingSlug) {
        throw new ConflictError(`Slug "${input.slug}" is already in use`);
      }
    }

    const now = new Date();
    const id = randomUUID();
    const created = await PermalinkModel.create({
      _id: id,
      passportId: input.passportId,
      organizationId: req.params.orgId,
      slug: input.slug ?? null,
      kind: PermalinkKind.OPEN_ASTRA,
      isOfficial: false,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({
      id: String(created._id),
      passportId: created.passportId,
      organizationId: created.organizationId,
      slug: created.slug,
      kind: created.kind,
      isOfficial: created.isOfficial,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    });
  });

  /** Public resolver for `/p/[permalink]`. */
  router.get("/p/:permalink", async (req, res) => {
    const ref = req.params.permalink;
    const permalink = await PermalinkModel.findOne({
      $or: [{ _id: ref }, { slug: ref }],
    }).lean();

    if (!permalink || !permalink.passportId) {
      throw new NotFoundError("Permalink not found");
    }

    const passport = await PassportModel.findOne({ _id: permalink.passportId }).lean();
    if (!passport) {
      throw new NotFoundError("Passport not found");
    }

    const status = passport.lastStatusChange?.status;
    if (status !== DigitalProductDocumentStatusDto.Published) {
      throw new NotFoundError("Passport is not published");
    }

    const shell = (passport.environment as any)?.assetAdministrationShells?.[0];
    res.json({
      permalinkId: String(permalink._id),
      slug: permalink.slug,
      isOfficial: permalink.isOfficial,
      passport: {
        id: String(passport._id),
        idShort: shell?.idShort ?? "Digital Product Passport",
        status,
        environment: passport.environment,
        updatedAt: passport.updatedAt,
      },
    });
  });

  return router;
}
