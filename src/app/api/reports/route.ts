import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { reportSchema } from "@/lib/validations";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limit = rateLimit(clientKey(request, "report"), 10, 30 * 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = await request.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report" },
        { status: 400 },
      );
    }

    const { targetType, targetId, reason, details } = parsed.data;
    const exists = await (async () => {
      if (targetType === "USER") return prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
      if (targetType === "GAME") return prisma.game.findUnique({ where: { id: targetId }, select: { id: true } });
      if (targetType === "POST") return prisma.communityPost.findUnique({ where: { id: targetId }, select: { id: true } });
      if (targetType === "TEAM") return prisma.team.findUnique({ where: { id: targetId }, select: { id: true } });
      return prisma.gameMessage.findUnique({ where: { id: targetId }, select: { id: true } });
    })();
    if (!exists) return NextResponse.json({ error: "Reported item not found" }, { status: 404 });

    const duplicate = await prisma.report.findFirst({
      where: { reporterId: session.id, targetType, targetId, status: "OPEN" },
    });
    if (duplicate) {
      return NextResponse.json({ error: "You already reported this. Our team will review it." }, { status: 400 });
    }

    const report = await prisma.report.create({
      data: {
        reporterId: session.id,
        targetType,
        targetId,
        reason,
        details: details || null,
      },
    });

    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    await notifyUsers(
      admins.map((admin) => admin.id),
      {
        type: "NEW_REPORT",
        title: `New ${targetType.toLowerCase()} report: ${reason}`,
        body: details || `Reported by ${session.name}`,
        link: "/admin?tab=reports",
        email: false,
      },
    );

    return NextResponse.json({ report: { id: report.id } }, { status: 201 });
  } catch (error) {
    console.error("Unable to submit report:", error);
    return NextResponse.json({ error: "Unable to submit report" }, { status: 500 });
  }
}
