import { NextResponse } from "next/server";
import { createSession, hashPassword, isSecureRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request, "register"), 5, 60 * 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    let user;
    try {
      user = await prisma.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          passwordHash,
        },
        select: { id: true, email: true, name: true },
      });
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        return NextResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 },
        );
      }
      throw error;
    }

    await createSession(user, { secure: isSecureRequest(request) });

    return NextResponse.json({ user });
  } catch (error) {
    console.error("Registration failed:", error);
    return NextResponse.json({ error: "Unable to create account" }, { status: 500 });
  }
}
