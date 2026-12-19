import { prisma } from "./prisma";
import { PENSACOLA_PARKS } from "./parks";
import { getParkSports } from "./sports";

export type ParkRecord = {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  address: string | null;
  latitude: number;
  longitude: number;
  description: string | null;
  photoUrl: string | null;
  parkingInfo: string | null;
  hours: string | null;
  amenities: string[];
  sports: string[];
  isActive: boolean;
};

function parseList(value: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(value ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function fallbackParks(): ParkRecord[] {
  return PENSACOLA_PARKS.map((park) => ({
    id: park.id,
    slug: park.id,
    name: park.name,
    city: park.city,
    state: park.state,
    address: `${park.name}, ${park.city}, ${park.state}`,
    latitude: park.latitude,
    longitude: park.longitude,
    description: `Public park in ${park.city}, ${park.state}.`,
    photoUrl: null,
    parkingInfo: null,
    hours: "Dawn to dusk",
    amenities: [],
    sports: getParkSports(park.id),
    isActive: true,
  }));
}

export async function listParkRecords(filters?: {
  q?: string;
  sport?: string;
  city?: string;
  includeInactive?: boolean;
}): Promise<ParkRecord[]> {
  let records: ParkRecord[] = [];
  try {
    const parks = await prisma.park.findMany({
      where: {
        ...(filters?.includeInactive ? {} : { isActive: true }),
        ...(filters?.city ? { city: filters.city } : {}),
      },
      orderBy: { name: "asc" },
    });
    records = parks.map((park) => ({
      id: park.id,
      slug: park.slug,
      name: park.name,
      city: park.city,
      state: park.state,
      address: park.address,
      latitude: park.latitude,
      longitude: park.longitude,
      description: park.description,
      photoUrl: park.photoUrl,
      parkingInfo: park.parkingInfo,
      hours: park.hours,
      amenities: parseList(park.amenities),
      sports: getParkSports(park.id, park.sports === "[]" ? "[]" : park.sports),
      isActive: park.isActive,
    }));
  } catch (error) {
    console.error("Park database unavailable, using built-in directory:", error);
  }

  if (records.length === 0) records = fallbackParks();

  const q = filters?.q?.trim().toLowerCase();
  return records.filter((park) => {
    if (q && !`${park.name} ${park.city} ${park.address ?? ""}`.toLowerCase().includes(q)) return false;
    if (filters?.sport && !park.sports.includes(filters.sport)) return false;
    return true;
  });
}

export async function getParkRecord(idOrSlug: string): Promise<ParkRecord | null> {
  try {
    const park = await prisma.park.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    });
    if (park) {
      return {
        id: park.id,
        slug: park.slug,
        name: park.name,
        city: park.city,
        state: park.state,
        address: park.address,
        latitude: park.latitude,
        longitude: park.longitude,
        description: park.description,
        photoUrl: park.photoUrl,
        parkingInfo: park.parkingInfo,
        hours: park.hours,
        amenities: parseList(park.amenities),
        sports: getParkSports(park.id, park.sports),
        isActive: park.isActive,
      };
    }
  } catch (error) {
    console.error("Park lookup failed, using built-in directory:", error);
  }
  const fallback = fallbackParks().find((park) => park.id === idOrSlug || park.slug === idOrSlug);
  return fallback ?? null;
}
