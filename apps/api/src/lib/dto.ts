import * as dtoNamespace from "@open-astra/dto";

const dto = ((dtoNamespace as unknown as { default?: typeof dtoNamespace }).default ??
  dtoNamespace) as typeof dtoNamespace;

export const {
  DigitalProductDocumentStatusChangeDtoSchema,
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationDtoSchema,
  DigitalProductDocumentStatusModificationMethodDto,
  PermalinkKind,
  PermalinkSlugSchema,
  StatusDtoSchema,
} = dto;

export type { DigitalProductDocumentStatusDtoType } from "@open-astra/dto";
