import { notFound, redirect } from "next/navigation";
import { CreateGameForm } from "@/components/create-game-form";
import { PageShell, SectionHeading } from "@/components/ui";
import { isActivePro, requireActiveUser } from "@/lib/api";
import { getGameById, serializeGame } from "@/lib/games";
import { listParkRecords } from "@/lib/parks-server";

export default async function EditGamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireActiveUser();
  if (!user) redirect(`/login?next=/games/${id}/edit`);
  if (!user.onboardingCompleted) redirect("/onboarding");

  const game = await getGameById(id);
  if (!game) notFound();
  if (game.hostId !== user.id) redirect(`/games/${id}`);
  if (!isActivePro(user)) redirect("/pro");

  const serialized = serializeGame(game);
  const parks = (await listParkRecords()).map((item) => ({
    id: item.id,
    name: item.name,
    city: item.city,
    state: item.state,
    latitude: item.latitude,
    longitude: item.longitude,
  }));

  return (
    <PageShell className="max-w-4xl">
      <SectionHeading
        eyebrow="Hosting"
        title="Edit game"
        description="Update the details players see. Everyone on the roster is notified when you save."
      />
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <CreateGameForm
          parks={parks}
          initial={{
            id: serialized.id,
            title: serialized.title,
            description: serialized.description,
            sport: serialized.sport,
            parkId: serialized.parkId,
            parkName: serialized.parkName,
            address: serialized.address,
            location: serialized.location,
            latitude: serialized.latitude,
            longitude: serialized.longitude,
            dateTime: serialized.dateTime,
            durationMinutes: serialized.durationMinutes,
            maxPlayers: serialized.maxPlayers,
            minPlayers: serialized.minPlayers,
            skillLevel: serialized.skillLevel,
            format: serialized.format,
            ageMin: serialized.ageMin,
            ageMax: serialized.ageMax,
            isPrivate: serialized.isPrivate,
            recurringRule: serialized.recurringRule,
            recurringUntil: serialized.recurringUntil ? new Date(serialized.recurringUntil).toISOString() : null,
            equipment: serialized.equipment,
            rules: serialized.rules,
            parkingInfo: serialized.parkingInfo,
            meetingPoint: serialized.meetingPoint,
          }}
        />
      </div>
    </PageShell>
  );
}
