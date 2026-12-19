"use client";

import { useRouter } from "next/navigation";
import { SecondaryButton } from "@/components/ui";

export function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <SecondaryButton onClick={handleLogout} type="button">
      Log out
    </SecondaryButton>
  );
}
