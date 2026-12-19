import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/api";

/** Legacy dashboard URL: send players to their games list. */
export default async function DashboardPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/my-games");
  if (!user.onboardingCompleted) redirect("/onboarding");
  redirect("/my-games");
}
