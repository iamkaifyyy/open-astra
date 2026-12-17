import { randomUUID } from "node:crypto";
import type {
  DigitalProductDocumentStatusDtoType,
  DigitalProductDocumentStatusModificationMethodDto,
} from "../lib/dto";
import { DigitalProductDocumentStatusDto } from "../lib/dto";
import { resolveNextDocumentStatus } from "./status-transition";

export interface InitialEnvironmentInput {
  idShort: string;
  description?: string;
  submodels?: Record<string, unknown>[];
  environment?: Record<string, unknown>;
}

/** Builds an AAS environment object from user input while preserving provided submodels. */
export function buildInitialEnvironment({
  idShort,
  description,
  submodels,
  environment,
}: InitialEnvironmentInput): Record<string, unknown> {
  if (environment) {
    return structuredClone(environment);
  }
  return {
    assetAdministrationShells: [
      {
        id: randomUUID(),
        idShort: idShort.trim(),
        modelType: "AssetAdministrationShell",
        description: description ? [{ language: "en", text: description }] : [],
        submodels: [],
      },
    ],
    submodels: submodels ?? [],
  };
}

/** Updates AAS shell metadata and/or environment fields on a document in place. */
export function applyEnvironmentUpdates(
  currentEnvironment: Record<string, any> | undefined,
  updates: {
    idShort?: string;
    description?: string;
    submodels?: Record<string, unknown>[];
    environment?: Record<string, unknown>;
  },
): Record<string, unknown> {
  if (updates.environment) {
    return structuredClone(updates.environment);
  }

  const nextEnv = structuredClone(currentEnvironment ?? { assetAdministrationShells: [], submodels: [] });
  const shells = Array.isArray(nextEnv.assetAdministrationShells)
    ? [...nextEnv.assetAdministrationShells]
    : [];
  const primaryShell = { ...(shells[0] ?? { id: randomUUID(), modelType: "AssetAdministrationShell", submodels: [] }) };

  if (updates.idShort !== undefined) {
    primaryShell.idShort = updates.idShort.trim();
  }
  if (updates.description !== undefined) {
    primaryShell.description = updates.description ? [{ language: "en", text: updates.description }] : [];
  }
  shells[0] = primaryShell;
  nextEnv.assetAdministrationShells = shells;

  if (updates.submodels !== undefined) {
    nextEnv.submodels = updates.submodels;
  }

  return nextEnv;
}

/** Formats a Mongoose passport or template document into a consistent API response shape. */
export function formatDigitalDocument(
  doc: Record<string, any>,
  fallbackIdShort: string,
  extra: Record<string, unknown> = {},
) {
  const shell = doc.environment?.assetAdministrationShells?.[0];
  const description = shell?.description?.[0]?.text ?? "";
  return {
    id: String(doc._id),
    organizationId: doc.organizationId,
    idShort: shell?.idShort ?? fallbackIdShort,
    description,
    environment: doc.environment,
    status: doc.lastStatusChange?.status ?? DigitalProductDocumentStatusDto.Draft,
    lastStatusChange: doc.lastStatusChange,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    ...extra,
  };
}

/** Applies a validated status transition to a Mongoose passport or template document. */
export function transitionDocumentStatus(
  doc: { lastStatusChange?: { status?: string }; updatedAt: Date },
  method: keyof typeof DigitalProductDocumentStatusModificationMethodDto,
) {
  const nextStatus = resolveNextDocumentStatus(
    doc.lastStatusChange?.status as DigitalProductDocumentStatusDtoType | undefined,
    method,
  );
  const now = new Date();
  doc.lastStatusChange = {
    status: nextStatus,
    changedAt: now,
    changedByUserId: "system",
  } as typeof doc.lastStatusChange;
  doc.updatedAt = now;
  return nextStatus;
}
