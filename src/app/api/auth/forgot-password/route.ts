import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forgotPasswordSchema } from "@/lib/validations";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request, "forgot-password"), 5, 15 * 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid email" },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    let devResetPath: string | undefined;

    if (user) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      const path = `/reset-password?token=${token}`;
      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
        process.env.APP_URL?.replace(/\/$/, "") ??
        "http://localhost:3000";
      const resetUrl = `${appUrl}${path}`;

      const resendKey = process.env.RESEND_API_KEY;
      if (resendKey) {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.NOTIFICATION_EMAIL_FROM ?? "PlayUp <onboarding@resend.dev>",
            to: [email],
            subject: "Reset your PlayUp password",
            text: `Use this link within the next hour to reset your password: ${resetUrl}`,
          }),
        }).catch((error) => console.error("Password reset email failed:", error));
      } else if (process.env.NODE_ENV !== "production") {
        // No email provider locally: return the link so developers can test the flow.
        devResetPath = path;
      }
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists for that email, a reset link has been sent.",
      ...(devResetPath ? { resetPath: devResetPath } : {}),
    });
  } catch (error) {
    console.error("Forgot password failed:", error);
    return NextResponse.json({ error: "Unable to process request" }, { status: 500 });
  }
}
