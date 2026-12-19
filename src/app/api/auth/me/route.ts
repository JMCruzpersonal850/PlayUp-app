import { NextResponse } from "next/server";
import { requireActiveUser, serializeAccount } from "@/lib/api";

export async function GET() {
  const user = await requireActiveUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({ user: serializeAccount(user) });
}
