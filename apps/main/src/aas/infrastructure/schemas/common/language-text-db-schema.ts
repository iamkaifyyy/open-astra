import { LanguageEnum } from "@open-astra/dto";
import { z } from "zod";

export const LanguageTextDbSchema = z.object({
  language: LanguageEnum,
  text: z.string(),
});
