import { PermissionEnum, PermissionKindEnum } from "@open-astra/dto";
import { z } from "zod/v4";

export const PermissionDbSchema = z.object({
  permission: PermissionEnum,
  kindOfPermission: PermissionKindEnum,
});
