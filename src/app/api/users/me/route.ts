import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateProfileSchema } from "@/lib/validations";
import { ageFromDob, serializeAccount } from "@/lib/api";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: { subscription: true },
  });
  if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  return NextResponse.json({ user: serializeAccount(user) });
}

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { favoriteSports, skillLevels, dateOfBirth, ...rest } = parsed.data;
    const data: Record<string, unknown> = { ...rest };

    if (favoriteSports) data.favoriteSports = JSON.stringify(favoriteSports);
    if (skillLevels) data.skillLevels = JSON.stringify(skillLevels);
    if (dateOfBirth) {
      const dob = new Date(`${dateOfBirth}T12:00:00.000Z`);
      if (Number.isNaN(dob.getTime())) {
        return NextResponse.json({ error: "Enter a valid date of birth" }, { status: 400 });
      }
      if (ageFromDob(dob) < 18) {
        return NextResponse.json(
          { error: "PlayUp is currently for adults 18 and older." },
          { status: 400 },
        );
      }
      data.dateOfBirth = dob;
    }

    const user = await prisma.user.update({
      where: { id: session.id },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        bio: true,
        location: true,
        avatarUrl: true,
        city: true,
        state: true,
        dateOfBirth: true,
        favoriteSports: true,
        skillLevels: true,
        preferredDistanceMiles: true,
        notifyEmail: true,
        notifyPush: true,
        notifyInApp: true,
        profileVisibility: true,
        onboardingCompleted: true,
      },
    });

    return NextResponse.json({ user: serializeAccount(user) });
  } catch (error) {
    console.error("Unable to update profile:", error);
    return NextResponse.json({ error: "Unable to update profile" }, { status: 500 });
  }
}
