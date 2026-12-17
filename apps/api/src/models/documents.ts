import mongoose, { Schema } from "mongoose";
import { DigitalProductDocumentStatusDto, PermalinkKind } from "../lib/dto";

const StatusChangeSchema = new Schema(
  {
    status: {
      type: String,
      enum: Object.values(DigitalProductDocumentStatusDto),
      required: true,
    },
    changedAt: { type: Date, required: true },
    changedByUserId: { type: String, required: true },
  },
  { _id: false },
);

const PassportDbSchema = new Schema(
  {
    _schemaVersion: { type: String, default: "1.3.0" },
    _id: { type: String, required: true },
    templateId: { type: String, default: null },
    organizationId: { type: String, required: true, index: true },
    environment: { type: Schema.Types.Mixed, required: true },
    lastStatusChange: { type: StatusChangeSchema, required: true },
    editingMode: { type: String, default: "Full" },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: "passports", versionKey: false },
);

const TemplateDbSchema = new Schema(
  {
    _schemaVersion: { type: String, default: "1.4.0" },
    _id: { type: String, required: true },
    organizationId: { type: String, required: true, index: true },
    environment: { type: Schema.Types.Mixed, required: true },
    lastStatusChange: { type: StatusChangeSchema, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: "templates", versionKey: false },
);

const PermalinkDbSchema = new Schema(
  {
    _schemaVersion: { type: String, default: "1.3.0" },
    _id: { type: String, required: true },
    passportId: { type: String, default: null, index: true },
    organizationId: { type: String, default: null, index: true },
    slug: { type: String, default: null },
    baseUrl: { type: String, default: null },
    publishedUrl: { type: String, default: null },
    kind: { type: String, default: PermalinkKind.OPEN_ASTRA },
    presentationConfigurationId: { type: String, default: null },
    uniqueProductIdentifierId: { type: String, default: null },
    gs1DataAttributes: { type: Schema.Types.Mixed, default: null },
    isOfficial: { type: Boolean, default: false },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: "permalinks", versionKey: false },
);

export const PassportModel =
  mongoose.models.ExpressPassport || mongoose.model("ExpressPassport", PassportDbSchema);

export const TemplateModel =
  mongoose.models.ExpressTemplate || mongoose.model("ExpressTemplate", TemplateDbSchema);

export const PermalinkModel =
  mongoose.models.ExpressPermalink || mongoose.model("ExpressPermalink", PermalinkDbSchema);
