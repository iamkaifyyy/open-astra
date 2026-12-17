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
  isOfficial: z.boolean().optional(),
});

const UpdatePermalinkInputSchema = z
  .object({
    slug: PermalinkSlugSchema.nullable().optional(),
    isOfficial: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

function formatPermalink(doc: Record<string, any>) {
  return {
    id: String(doc._id),
    passportId: doc.passportId,
    organizationId: doc.organizationId,
    slug: doc.slug,
    kind: doc.kind,
    isOfficial: doc.isOfficial,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Organization-scoped CRUD routes mounted at `/api/v1/organizations/:orgId/permalinks`. */
export function createPermalinksRouter(): Router {
  const router = Router({ mergeParams: true });

  router.get("/", async (req, res) => {
    const { orgId } = req.params as { orgId: string };
    const passportId = typeof req.query.passportId === "string" ? req.query.passportId : undefined;

    const filter: Record<string, unknown> = { organizationId: orgId };
    if (passportId) {
      filter.passportId = passportId;
    }

    const docs = await PermalinkModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ result: docs.map(formatPermalink) });
  });

  router.get("/:permalinkId", async (req, res) => {
    const { orgId, permalinkId } = req.params as { orgId: string; permalinkId: string };
    const doc = await PermalinkModel.findOne({ _id: permalinkId, organizationId: orgId }).lean();
    if (!doc) {
      throw new NotFoundError("Permalink not found");
    }
    res.json(formatPermalink(doc));
  });

  router.post("/", async (req, res) => {
    const { orgId } = req.params as { orgId: string };
    const input = CreatePermalinkInputSchema.parse(req.body);
    const passport = await PassportModel.findOne({
      _id: input.passportId,
      organizationId: orgId,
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
    if (input.isOfficial) {
      await PermalinkModel.updateMany(
        { passportId: input.passportId, organizationId: orgId, isOfficial: true },
        { $set: { isOfficial: false, updatedAt: now } },
      );
    }

    const created = await PermalinkModel.create({
      _id: id,
      passportId: input.passportId,
      organizationId: orgId,
      slug: input.slug ?? null,
      kind: PermalinkKind.OPEN_ASTRA,
      isOfficial: Boolean(input.isOfficial),
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json(formatPermalink(created.toObject()));
  });

  router.patch("/:permalinkId", async (req, res) => {
    const { orgId, permalinkId } = req.params as { orgId: string; permalinkId: string };
    const input = UpdatePermalinkInputSchema.parse(req.body ?? {});
    const doc = await PermalinkModel.findOne({ _id: permalinkId, organizationId: orgId });
    if (!doc) {
      throw new NotFoundError("Permalink not found");
    }

    if (input.slug !== undefined) {
      if (input.slug !== null) {
        const conflict = await PermalinkModel.findOne({
          slug: input.slug,
          _id: { $ne: permalinkId },
        }).lean();
        if (conflict) {
          throw new ConflictError(`Slug "${input.slug}" is already in use`);
        }
      }
      doc.slug = input.slug;
    }

    const now = new Date();
    if (input.isOfficial === true && doc.passportId) {
      await PermalinkModel.updateMany(
        { passportId: doc.passportId, organizationId: orgId, _id: { $ne: permalinkId } },
        { $set: { isOfficial: false, updatedAt: now } },
      );
      doc.isOfficial = true;
    } else if (input.isOfficial === false) {
      doc.isOfficial = false;
    }

    doc.updatedAt = now;
    await doc.save();

    res.json(formatPermalink(doc.toObject()));
  });

  router.delete("/:permalinkId", async (req, res) => {
    const { orgId, permalinkId } = req.params as { orgId: string; permalinkId: string };
    const deleted = await PermalinkModel.findOneAndDelete({
      _id: permalinkId,
      organizationId: orgId,
    });
    if (!deleted) {
      throw new NotFoundError("Permalink not found");
    }
    res.status(204).end();
  });

  return router;
}

/** Public resolver routes mounted at `/api/v1` for `/p/:permalink`. */
export function createPublicPermalinksRouter(): Router {
  const router = Router();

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
