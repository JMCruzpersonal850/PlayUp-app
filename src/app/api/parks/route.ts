import { NextResponse } from "next/server";
import { listParkRecords } from "@/lib/parks-server";
import { getPublicConfig } from "@/lib/env";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const sport = searchParams.get("sport") ?? "";
  const city = searchParams.get("city") ?? "";
  const parks = await listParkRecords({ q, sport, city });

  return NextResponse.json({
    count: parks.length,
    parks,
    center: parks[0]
      ? { lat: parks[0].latitude, lng: parks[0].longitude }
      : { lat: 30.4383, lng: -87.2169 },
    cities: [...new Set(parks.map((park) => `${park.city}, ${park.state}`))],
    maps: getPublicConfig(),
  });
}
