import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  const { id } = await context.params;
  const report = await prisma.report.findUnique({ where: { id } });
  if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404 });

  try {
    const body = (await request.json()) as {
      status?: string;
      resolutionNote?: string;
      suspendUser?: boolean;
    };
    if (!["RESOLVED", "DISMISSED", "OPEN"].includes(body.status ?? "")) {
      return NextResponse.json({ error: "Invalid report status" }, { status: 400 });
    }

    if (body.status === "RESOLVED" && body.suspendUser && report.targetType === "USER") {
      const target = await prisma.user.findUnique({ where: { id: report.targetId }, select: { id: true } });
      if (target && target.id !== admin!.id) {
        await prisma.user.update({
          where: { id: target.id },
          data: { isSuspended: true, suspendedReason: report.reason },
        });
        await writeAudit(admin!.id, "USER_SUSPENDED", "User", target.id, { reportId: id, reason: report.reason });
      }
    }

    const updated = await prisma.report.update({
      where: { id },
      data: {
        status: body.status,
        resolutionNote: body.resolutionNote?.trim() || null,
        resolvedById: body.status === "OPEN" ? null : admin!.id,
        resolvedAt: body.status === "OPEN" ? null : new Date(),
      },
    });

    await writeAudit(admin!.id, `REPORT_${body.status}`, "Report", id, {
      targetType: report.targetType,
      targetId: report.targetId,
      note: body.resolutionNote,
    });

    return NextResponse.json({ report: { ...updated, resolvedAt: updated.resolvedAt?.toISOString() ?? null } });
  } catch (error) {
    console.error("Unable to update report:", error);
    return NextResponse.json({ error: "Unable to update report" }, { status: 500 });
  }
}
