import { Query } from "@nestjs/common";
import { ZodValidationPipe } from "@open-astra/exception";
import { InvitationStatusDtoEnum } from "@open-astra/dto";

export const InvitationStatusQueryParamSchema = InvitationStatusDtoEnum.optional().meta({
  description: "Filter invitations by status",
  example: "pending",
  param: { in: "query", name: "status" },
});

export const InvitationStatusQueryParam = () =>
  Query("status", new ZodValidationPipe(InvitationStatusQueryParamSchema));
