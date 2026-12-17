import { KeyTypesEnum } from "@open-astra/dto";
import { z } from "zod";

export const KeyDbSchema = z.object({
  type: KeyTypesEnum,
  value: z.string(),
});
