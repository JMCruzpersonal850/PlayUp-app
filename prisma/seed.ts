import path from "node:path";
import { config } from "dotenv";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { hash } from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import parks from "../src/data/pensacola-parks.json";

config();

if (process.env.NODE_ENV === "production" && process.env.PLAYUP_ALLOW_PRODUCTION_SEED !== "true") {
  throw new Error("Refusing to seed production data. Set PLAYUP_ALLOW_PRODUCTION_SEED=true only for an intentional seed operation.");
}

function getDatabaseUrl() {
  const configured = process.env.DATABASE_URL ?? "file:./dev.db";
  if (!configured.startsWith("file:")) {
    return configured;
  }

  const filePath = configured.replace(/^file:/, "");
  if (path.isAbsolute(filePath)) {
    return configured;
  }

  return `file:${path.join(process.cwd(), filePath)}`;
}

const databaseUrl = getDatabaseUrl();
const isRemote = databaseUrl.startsWith("libsql:") || databaseUrl.startsWith("https://");

if (isRemote && !process.env.TURSO_AUTH_TOKEN) {
  throw new Error("TURSO_AUTH_TOKEN is required to seed a remote Turso database.");
}

const adapter = isRemote
  ? new PrismaLibSql({ url: databaseUrl, authToken: process.env.TURSO_AUTH_TOKEN })
  : new PrismaBetterSqlite3({ url: databaseUrl });
const prisma = new PrismaClient({ adapter });

const SPORTS = [
  { slug: "basketball", name: "Basketball", icon: "🏀", minTeamSize: 1, maxTeamSize: 5, defaultMaxPlayers: 10, defaultFormat: "5v5", scoringType: "points", sortOrder: 1 },
  { slug: "soccer", name: "Soccer", icon: "⚽", minTeamSize: 4, maxTeamSize: 11, defaultMaxPlayers: 14, defaultFormat: "7v7", scoringType: "goals", sortOrder: 2 },
  { slug: "tennis", name: "Tennis", icon: "🎾", minTeamSize: 1, maxTeamSize: 2, defaultMaxPlayers: 4, defaultFormat: "Doubles", scoringType: "sets", sortOrder: 3 },
  { slug: "volleyball", name: "Volleyball", icon: "🏐", minTeamSize: 2, maxTeamSize: 6, defaultMaxPlayers: 12, defaultFormat: "6v6", scoringType: "sets", sortOrder: 4 },
  { slug: "pickleball", name: "Pickleball", icon: "🏓", minTeamSize: 1, maxTeamSize: 2, defaultMaxPlayers: 4, defaultFormat: "Doubles", scoringType: "points", sortOrder: 5 },
  { slug: "football", name: "Football", icon: "🏈", minTeamSize: 4, maxTeamSize: 11, defaultMaxPlayers: 14, defaultFormat: "7v7", scoringType: "points", sortOrder: 6 },
  { slug: "baseball", name: "Baseball", icon: "⚾", minTeamSize: 6, maxTeamSize: 9, defaultMaxPlayers: 18, defaultFormat: "Pickup", scoringType: "runs", sortOrder: 7 },
  { slug: "running", name: "Running", icon: "🏃", minTeamSize: 1, maxTeamSize: 1, defaultMaxPlayers: 20, defaultFormat: "Group run", scoringType: "distance", sortOrder: 8 },
  { slug: "ultimate-frisbee", name: "Ultimate Frisbee", icon: "🥏", minTeamSize: 5, maxTeamSize: 7, defaultMaxPlayers: 14, defaultFormat: "7v7", scoringType: "points", sortOrder: 9 },
  { slug: "other", name: "Other", icon: "🎯", minTeamSize: 1, maxTeamSize: 10, defaultMaxPlayers: 10, defaultFormat: "Pickup", scoringType: "points", sortOrder: 10 },
];

async function main() {
  // Delete in dependency order so the seed can be re-run at any time in development.
  await prisma.postReaction.deleteMany();
  await prisma.postComment.deleteMany();
  await prisma.communityPost.deleteMany();
  await prisma.gameMessage.deleteMany();
  await prisma.teamMessage.deleteMany();
  await prisma.directMessage.deleteMany();
  await prisma.gameInvite.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.friendship.deleteMany();
  await prisma.block.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.report.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.gameParticipant.deleteMany();
  await prisma.game.deleteMany();
  await prisma.user.deleteMany();
  await prisma.park.deleteMany();
  await prisma.sport.deleteMany();

  await prisma.sport.createMany({
    data: SPORTS.map(({ slug, ...sport }) => ({ id: slug, slug, ...sport })),
  });

  await prisma.park.createMany({
    data: parks.map((park) => ({
      id: park.id,
      slug: park.id,
      name: park.name,
      city: park.city,
      state: park.state,
      latitude: park.latitude,
      longitude: park.longitude,
      address: `${park.name}, ${park.city}, ${park.state}`,
      description: `Public park in ${park.city}, ${park.state}.`,
      amenities: "[]",
      sports: "[]",
    })),
  });

  const passwordHash = await hash("password123", 10);

  const [alex, jordan, sam] = await Promise.all([
    prisma.user.create({
      data: {
        name: "Alex Rivera",
        email: "alex@playup.dev",
        passwordHash,
        dateOfBirth: new Date("1994-05-12T12:00:00.000Z"),
        location: "Pensacola, FL",
        city: "Pensacola",
        state: "FL",
        bio: "Weekend hoop runner at Bayview Park.",
        avatarUrl: null,
        favoriteSports: JSON.stringify(["Basketball", "Running"]),
        skillLevels: JSON.stringify({ Basketball: "Intermediate", Running: "Beginner" }),
        onboardingCompleted: true,
        role: "ADMIN",
        subscription: {
          create: {
            status: "ACTIVE",
            interval: "monthly",
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        },
      },
    }),
    prisma.user.create({
      data: {
        name: "Jordan Lee",
        email: "jordan@playup.dev",
        passwordHash,
        dateOfBirth: new Date("1990-08-21T12:00:00.000Z"),
        location: "Pensacola, FL",
        city: "Pensacola",
        state: "FL",
        bio: "Soccer captain looking for consistent Sunday runs.",
        favoriteSports: JSON.stringify(["Soccer", "Football", "Ultimate Frisbee"]),
        skillLevels: JSON.stringify({ Soccer: "Advanced", Football: "Intermediate" }),
        onboardingCompleted: true,
        subscription: {
          create: {
            status: "ACTIVE",
            interval: "annual",
            currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          },
        },
      },
    }),
    prisma.user.create({
      data: {
        name: "Sam Patel",
        email: "sam@playup.dev",
        passwordHash,
        dateOfBirth: new Date("1997-02-03T12:00:00.000Z"),
        location: "Pensacola, FL",
        city: "Pensacola",
        state: "FL",
        bio: "Tennis doubles enthusiast.",
        favoriteSports: JSON.stringify(["Tennis", "Pickleball", "Volleyball"]),
        skillLevels: JSON.stringify({ Tennis: "Advanced", Pickleball: "Beginner" }),
        onboardingCompleted: true,
      },
    }),
  ]);

  const now = new Date();
  const future = (days: number, hour: number, minute = 0) => {
    const date = new Date(now);
    date.setDate(date.getDate() + days);
    date.setHours(hour, minute, 0, 0);
    return date;
  };

  const basketball = await prisma.game.create({
    data: {
      title: "Sunset 5v5 at Bayview",
      description: "Full court run. Bring both a light and dark jersey.",
      sport: "Basketball",
      location: "Pensacola, FL",
      address: "Bayview Park, 2001 E Lloyd St, Pensacola, FL 32503",
      parkId: "bayview-park",
      parkName: "Bayview Park",
      latitude: 30.432782,
      longitude: -87.190504,
      dateTime: future(2, 18, 30),
      durationMinutes: 120,
      format: "5v5",
      minPlayers: 6,
      maxPlayers: 10,
      skillLevel: "Intermediate",
      equipment: "Light and dark jersey, water",
      rules: "Call your own fouls. First to 21 wins.",
      meetingPoint: "Outdoor basketball courts",
      hostId: alex.id,
      participants: {
        create: [
          { userId: alex.id, status: "JOINED", team: "A" },
          { userId: jordan.id, status: "JOINED", team: "B" },
        ],
      },
      messages: {
        create: [
          { userId: alex.id, body: "I'll bring extra cones and a spare ball." },
          { userId: jordan.id, body: "I'll have a light and dark jersey ready." },
        ],
      },
    },
  });

  const soccer = await prisma.game.create({
    data: {
      title: "Sunday Morning 7v7 Soccer",
      description: "Friendly run. Cleats recommended, no slide tackles.",
      sport: "Soccer",
      location: "Pensacola, FL",
      address: "Roger Scott Athletic Complex, Pensacola, FL",
      parkId: "roger-scott-athletic-complex",
      parkName: "Roger Scott Athletic Complex",
      latitude: 30.4673,
      longitude: -87.19722,
      dateTime: future(4, 9, 0),
      durationMinutes: 90,
      format: "7v7",
      maxPlayers: 14,
      skillLevel: "All levels",
      equipment: "Cleats, shin guards, water",
      rules: "No slide tackles. Subs every 10 minutes.",
      hostId: jordan.id,
      participants: {
        create: [
          { userId: jordan.id, status: "JOINED", team: "A" },
          { userId: sam.id, status: "JOINED", team: "B" },
        ],
      },
    },
  });

  await prisma.game.create({
    data: {
      title: "Doubles Tennis at Seville Square",
      description: "Need one more for rotating doubles sets.",
      sport: "Tennis",
      location: "Pensacola, FL",
      address: "Seville Square, Pensacola, FL",
      parkId: "seville-square",
      parkName: "Seville Square",
      latitude: 30.409579,
      longitude: -87.209837,
      dateTime: future(3, 17, 0),
      durationMinutes: 90,
      format: "Doubles",
      maxPlayers: 4,
      skillLevel: "Advanced",
      equipment: "Racquet and water",
      hostId: sam.id,
      participants: {
        create: [{ userId: sam.id, status: "JOINED", team: "A" }],
      },
    },
  });

  await prisma.game.create({
    data: {
      title: "After-work Pickleball Mixer",
      description: "All equipment provided. Great for first-timers.",
      sport: "Pickleball",
      location: "Pensacola, FL",
      address: "Community Maritime Park, Pensacola, FL",
      parkId: "community-maritime-park",
      parkName: "Community Maritime Park",
      latitude: 30.403879,
      longitude: -87.218914,
      dateTime: future(5, 19, 0),
      durationMinutes: 90,
      format: "Doubles",
      maxPlayers: 8,
      skillLevel: "Beginner",
      equipment: "Paddles provided",
      hostId: alex.id,
      participants: {
        create: [{ userId: alex.id, status: "JOINED", team: "A" }],
      },
    },
  });

  const completed = await prisma.game.create({
    data: {
      title: "Friday Night 3v3 at Bayview",
      description: "Quick 3v3 run to wrap up the week.",
      sport: "Basketball",
      location: "Pensacola, FL",
      address: "Bayview Park, 2001 E Lloyd St, Pensacola, FL 32503",
      parkId: "bayview-park",
      parkName: "Bayview Park",
      latitude: 30.432782,
      longitude: -87.190504,
      dateTime: future(-5, 18, 0),
      durationMinutes: 90,
      format: "3v3",
      maxPlayers: 6,
      skillLevel: "Intermediate",
      status: "COMPLETED",
      winningSide: "A",
      scoreA: 21,
      scoreB: 17,
      completedAt: future(-5, 19, 30),
      resultsPublishedAt: future(-5, 19, 35),
      hostId: alex.id,
      participants: {
        create: [
          { userId: alex.id, status: "JOINED", team: "A", attendance: "PRESENT", checkedInAt: future(-5, 17, 50) },
          { userId: jordan.id, status: "JOINED", team: "A", attendance: "PRESENT", checkedInAt: future(-5, 17, 55) },
          { userId: sam.id, status: "JOINED", team: "B", attendance: "PRESENT", checkedInAt: future(-5, 17, 58) },
        ],
      },
    },
  });

  const friendshipA = await prisma.friendship.create({
    data: { requesterId: alex.id, addresseeId: jordan.id, status: "ACCEPTED", respondedAt: now },
  });
  await prisma.friendship.create({
    data: { requesterId: jordan.id, addresseeId: sam.id, status: "ACCEPTED", respondedAt: now },
  });
  void friendshipA;

  const team = await prisma.team.create({
    data: {
      name: "Bayview Ballers",
      sport: "Basketball",
      description: "Pickup crew that runs at Bayview Park most weekends.",
      captainId: alex.id,
      members: {
        create: [
          { userId: alex.id, role: "CAPTAIN", status: "ACTIVE" },
          { userId: jordan.id, role: "CO_CAPTAIN", status: "ACTIVE" },
          { userId: sam.id, role: "MEMBER", status: "INVITED" },
        ],
      },
      messages: {
        create: [{ userId: alex.id, body: "Welcome to the Bayview Ballers chat!" }],
      },
    },
  });

  await prisma.directMessage.createMany({
    data: [
      { senderId: jordan.id, recipientId: alex.id, body: "You hooping at Bayview this week?", createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000) },
      { senderId: alex.id, recipientId: jordan.id, body: "Yep, Saturday evening. I'll post the game tonight.", createdAt: new Date(now.getTime() - 90 * 60 * 1000) },
    ],
  });

  const feedPost = await prisma.communityPost.create({
    data: {
      userId: jordan.id,
      sport: "Soccer",
      body: "Great turnout at Roger Scott this morning. Looking to make Sunday 7v7 a weekly habit.",
      reactions: {
        create: [
          { userId: alex.id, emoji: "🔥" },
          { userId: sam.id, emoji: "👍" },
        ],
      },
      comments: {
        create: [
          { userId: alex.id, body: "Count me in next Sunday." },
          { userId: sam.id, body: "I can bring a spare set of bibs." },
        ],
      },
    },
  });
  void feedPost;

  await prisma.notification.createMany({
    data: [
      {
        userId: alex.id,
        type: "GAME_JOINED",
        title: "Jordan joined Sunset 5v5 at Bayview",
        body: "Your roster is now 2/10.",
        link: `/games/${basketball.id}`,
      },
      {
        userId: alex.id,
        type: "RESULTS_PUBLISHED",
        title: "Results published for Friday Night 3v3 at Bayview",
        body: "Team A won 21-17.",
        link: `/games/${completed.id}`,
        readAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
      },
      {
        userId: jordan.id,
        type: "GAME_INVITE",
        title: "Alex invited you to Sunset 5v5 at Bayview",
        body: "Tap to view the game and join.",
        link: `/games/${basketball.id}`,
      },
      {
        userId: sam.id,
        type: "TEAM_INVITE",
        title: "Alex invited you to join Bayview Ballers",
        body: "Basketball team",
        link: `/teams/${team.id}`,
      },
      {
        userId: jordan.id,
        type: "FRIEND_REQUEST",
        title: "Sam wants to play on your team",
        link: "/friends",
      },
    ],
  });

  console.log("Seeded PlayUp demo data:");
  console.log("- alex@playup.dev / password123 (admin + Pro host)");
  console.log("- jordan@playup.dev / password123 (Pro host)");
  console.log("- sam@playup.dev / password123 (free player)");
  console.log(`- ${SPORTS.length} sports, ${parks.length} Pensacola parks`);
  console.log(`- ${basketball.title}, ${soccer.title}, plus 2 upcoming and 1 completed game`);
  console.log("- 1 team, 3 friendships, 2 direct messages, community feed, notifications");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
