import {
  DigitalProductDocumentStatusChangeDtoSchema,
  DigitalProductDocumentStatusDto,
  DigitalProductDocumentStatusModificationMethodDto,
  type DigitalProductDocumentStatusDtoType,
} from "../lib/dto";
import { ConflictError } from "@open-astra/exception/errors";

const METHOD_TO_TARGET_STATUS: Record<
  (typeof DigitalProductDocumentStatusModificationMethodDto)[keyof typeof DigitalProductDocumentStatusModificationMethodDto],
  DigitalProductDocumentStatusDtoType
> = {
  [DigitalProductDocumentStatusModificationMethodDto.Publish]:
    DigitalProductDocumentStatusDto.Published,
  [DigitalProductDocumentStatusModificationMethodDto.Archive]:
    DigitalProductDocumentStatusDto.Archived,
  [DigitalProductDocumentStatusModificationMethodDto.Restore]:
    DigitalProductDocumentStatusDto.Draft,
};

/** Validates and computes the next document status according to @open-astra/dto rules. */
export function resolveNextDocumentStatus(
  currentStatus: DigitalProductDocumentStatusDtoType | null | undefined,
  method: keyof typeof DigitalProductDocumentStatusModificationMethodDto,
): DigitalProductDocumentStatusDtoType {
  const nextStatus = METHOD_TO_TARGET_STATUS[method];
  const check = DigitalProductDocumentStatusChangeDtoSchema.safeParse({
    previousStatus: currentStatus ?? null,
    currentStatus: nextStatus,
  });
  if (!check.success) {
    throw new ConflictError(
      `Cannot ${method.toLowerCase()} from status "${currentStatus ?? "Unknown"}"`,
    );
  }
  return nextStatus;
}
