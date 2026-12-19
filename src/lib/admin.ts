import { prisma } from "./prisma";

export async function writeAudit(
  actorId: string | null,
  action: string,
  entityType?: string,
  entityId?: string,
  details?: unknown,
) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId,
        action,
        entityType: entityType ?? null,
        entityId: entityId ?? null,
        details: details === undefined ? null : JSON.stringify(details).slice(0, 2000),
      },
    });
  } catch (error) {
    console.error("Unable to write audit log:", error);
  }
}

export function parseList(value: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(value ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function parseRecord(value: string | null | undefined): Record<string, string> {
  try {
    const parsed = JSON.parse(value ?? "{}") as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      );
    }
  } catch {
    // ignore
  }
  return {};
}
