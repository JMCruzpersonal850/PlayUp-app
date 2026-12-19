import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ageFromDob, serializeAccount } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { onboardingSchema } from "@/lib/validations";

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const dob = new Date(`${parsed.data.dateOfBirth}T12:00:00.000Z`);
    if (Number.isNaN(dob.getTime())) {
      return NextResponse.json({ error: "Enter a valid date of birth" }, { status: 400 });
    }
    if (ageFromDob(dob) < 18) {
      return NextResponse.json(
        { error: "PlayUp is currently for adults 18 and older." },
        { status: 400 },
      );
    }

    const { favoriteSports, skillLevels, ...rest } = parsed.data;

    const user = await prisma.user.update({
      where: { id: session.id },
      data: {
        ...rest,
        dateOfBirth: dob,
        avatarUrl: rest.avatarUrl ?? "",
        favoriteSports: JSON.stringify(favoriteSports),
        skillLevels: JSON.stringify(
          Object.fromEntries(
            Object.entries(skillLevels ?? {}).filter(([sport]) =>
              (favoriteSports as string[]).includes(sport),
            ),
          ),
        ),
        location: `${rest.city}, ${rest.state}`,
        onboardingCompleted: true,
      },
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
        role: true,
      },
    });

    return NextResponse.json({ user: serializeAccount(user) });
  } catch (error) {
    console.error("Unable to save onboarding:", error);
    return NextResponse.json({ error: "Unable to save your profile" }, { status: 500 });
  }
}
