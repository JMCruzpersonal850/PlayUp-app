import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  const { id } = await context.params;
  const target = await prisma.user.findUnique({ where: { id }, include: { subscription: true } });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  try {
    const body = (await request.json()) as {
      action?: string;
      reason?: string;
      role?: string;
      interval?: string;
    };

    if (body.action === "suspend") {
      if (target.id === admin!.id) {
        return NextResponse.json({ error: "You cannot suspend your own account" }, { status: 400 });
      }
      await prisma.user.update({
        where: { id },
        data: { isSuspended: true, suspendedReason: body.reason?.trim() || "Policy violation" },
      });
      await writeAudit(admin!.id, "USER_SUSPENDED", "User", id, { reason: body.reason });
      return NextResponse.json({ success: true });
    }

    if (body.action === "unsuspend") {
      await prisma.user.update({
        where: { id },
        data: { isSuspended: false, suspendedReason: null },
      });
      await writeAudit(admin!.id, "USER_UNSUSPENDED", "User", id);
      return NextResponse.json({ success: true });
    }

    if (body.action === "role") {
      if (!["USER", "ADMIN"].includes(body.role ?? "")) {
        return NextResponse.json({ error: "Role must be USER or ADMIN" }, { status: 400 });
      }
      if (target.id === admin!.id && body.role !== "ADMIN") {
        return NextResponse.json({ error: "You cannot remove your own admin role" }, { status: 400 });
      }
      await prisma.user.update({ where: { id }, data: { role: body.role } });
      await writeAudit(admin!.id, "USER_ROLE_CHANGED", "User", id, { role: body.role });
      return NextResponse.json({ success: true });
    }

    if (body.action === "grant-pro") {
      const interval = body.interval === "annual" ? "annual" : "monthly";
      const days = interval === "annual" ? 365 : 30;
      await prisma.subscription.upsert({
        where: { userId: id },
        create: {
          userId: id,
          status: "ACTIVE",
          interval,
          currentPeriodEnd: new Date(Date.now() + days * 86400000),
        },
        update: {
          status: "ACTIVE",
          interval,
          currentPeriodEnd: new Date(Date.now() + days * 86400000),
          cancelAtPeriodEnd: false,
        },
      });
      await writeAudit(admin!.id, "PRO_GRANTED", "Subscription", id, { interval, reason: body.reason });
      await notifyUser(id, {
        type: "MEMBERSHIP_UPDATED",
        title: "PlayUp Pro is active",
        body: `An administrator enabled your ${interval} Pro Host membership.`,
        link: "/settings",
      });
      return NextResponse.json({ success: true });
    }

    if (body.action === "revoke-pro") {
      await prisma.subscription.upsert({
        where: { userId: id },
        create: { userId: id, status: "CANCELED", interval: "monthly" },
        update: { status: "CANCELED", cancelAtPeriodEnd: false, currentPeriodEnd: new Date() },
      });
      await writeAudit(admin!.id, "PRO_REVOKED", "Subscription", id, { reason: body.reason });
      await notifyUser(id, {
        type: "MEMBERSHIP_UPDATED",
        title: "Your Pro membership changed",
        body: "An administrator moved your account to the Free Player plan.",
        link: "/settings",
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    console.error("Unable to update user:", error);
    return NextResponse.json({ error: "Unable to update user" }, { status: 500 });
  }
}
