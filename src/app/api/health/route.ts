import { NextResponse } from "next/server";
import { getDatabaseKind, getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";

import {
  getConfiguredMapId,
  getGooglePlacesKey,
  hasGoogleMapsClientKey,
} from "@/lib/google-config";

export async function GET() {
  const env = getEnv();
  if (env.isProduction) {
    try {
      await prisma.user.count();
      return NextResponse.json({
        status: "ok",
        database: getDatabaseKind(env.databaseUrl),
        maps: {
          clientKey: hasGoogleMapsClientKey(),
          placesKey: Boolean(getGooglePlacesKey()),
          mapId: Boolean(getConfiguredMapId()),
        },
        auth: { jwtConfigured: env.jwtSecret.length >= 32 && env.jwtSecret !== "playup-dev-secret-change-in-production" },
      });
    } catch {
      return NextResponse.json({ status: "error", message: "Database unavailable" }, { status: 503 });
    }
  }

  try {
    await prisma.user.count();
    return NextResponse.json({
      status: "ok",
      database: getDatabaseKind(env.databaseUrl),
      maps: {
        clientKey: hasGoogleMapsClientKey(),
        placesKey: Boolean(getGooglePlacesKey()),
        mapId: Boolean(getConfiguredMapId()),
      },
      auth: {
        jwtConfigured: env.jwtSecret !== "playup-dev-secret-change-in-production",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : "Health check failed",
      },
      { status: 500 },
    );
  }
}
