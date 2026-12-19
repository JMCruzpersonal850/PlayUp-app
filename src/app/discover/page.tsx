import { redirect } from "next/navigation";

/** Alias for the Discover tab: /games hosts the discovery list, filters and map. */
export default function DiscoverPage() {
  redirect("/games");
}
