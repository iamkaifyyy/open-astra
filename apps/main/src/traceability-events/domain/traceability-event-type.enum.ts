export const TraceabilityEventType = {
  OPENEPCIS: "OPENEPCIS",
  UNTP: "UNTP",
  OPEN_ASTRA: "OPEN_ASTRA",
} as const;

export type TraceabilityEventType_TYPE =
  (typeof TraceabilityEventType)[keyof typeof TraceabilityEventType];
