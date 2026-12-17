import { AssetKindEnum } from "@open-astra/dto";
import { z } from "zod";
import { ResourceDbSchema } from "./resource-db-schema";
import { SpecificAssetIdDbSchema } from "./specific-asset-id-db-schema";

export const AssetInformationDbSchema = z.object({
  assetKind: AssetKindEnum,
  globalAssetId: z.nullish(z.string()),
  specificAssetIds: SpecificAssetIdDbSchema.array().default([]),
  assetType: z.nullish(z.string()),
  defaultThumbnails: ResourceDbSchema.array().default([]),
});
