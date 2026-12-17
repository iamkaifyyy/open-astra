export const OpenAstraEventType = {
  UNIQUE_PRODUCT_IDENTIFIER_CREATED: "UNIQUE_PRODUCT_IDENTIFIER_CREATED",
  ITEM_CREATED: "ITEM_CREATED",
} as const;

export type OpenAstraEventType_TYPE = (typeof OpenAstraEventType)[keyof typeof OpenAstraEventType];
