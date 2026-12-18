import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnv({ path: path.join(root, ".env"), quiet: true });

// Support `npm run start -- -p 3100` (and `--port=3100`) like `next start` did.
const args = process.argv.slice(2);
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if ((arg === "-p" || arg === "--port") && args[index + 1]) {
    process.env.PORT = args[index + 1];
    index += 1;
  } else if (arg.startsWith("--port=")) {
    process.env.PORT = arg.slice("--port=".length);
  } else if ((arg === "-H" || arg === "--hostname") && args[index + 1]) {
    process.env.HOSTNAME = args[index + 1];
    index += 1;
  } else if (arg.startsWith("--hostname=")) {
    process.env.HOSTNAME = arg.slice("--hostname=".length);
  }
}

const standaloneDir = path.join(root, ".next", "standalone");
const serverFile = path.join(standaloneDir, "server.js");

if (!existsSync(serverFile)) {
  console.error("No production build found. Run `npm run build` first.");
  process.exit(1);
}

// `output: "standalone"` does not copy static assets, so place them next to server.js.
for (const [from, to] of [
  [path.join(root, "public"), path.join(standaloneDir, "public")],
  [path.join(root, ".next", "static"), path.join(standaloneDir, ".next", "static")],
]) {
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true, force: true });
  }
}

// server.js changes its working directory to the standalone folder, so a
// relative SQLite path must be resolved against the project root first.
// Local standalone preview defaults: allow the local SQLite file and avoid
// running with the public dev JWT secret. Hosted deployments run server.js
// directly (Docker/Render) or via Vercel and keep the strict production checks.
if (!process.env.PLAYUP_ALLOW_SQLITE) {
  process.env.PLAYUP_ALLOW_SQLITE = "true";
}
if (
  !process.env.JWT_SECRET ||
  process.env.JWT_SECRET === "playup-dev-secret-change-in-production"
) {
  process.env.JWT_SECRET = randomBytes(48).toString("base64url");
  console.warn(
    "[playup] JWT_SECRET is not set; using a temporary local secret. Set JWT_SECRET in .env to keep sessions across restarts.",
  );
}

const databaseUrl = process.env.DATABASE_URL;
if (databaseUrl?.startsWith("file:")) {
  const filePath = databaseUrl.slice("file:".length);
  if (filePath && !path.isAbsolute(filePath)) {
    process.env.DATABASE_URL = `file:${path.resolve(root, filePath)}`;
  }
}

const child = spawn(process.execPath, [serverFile], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 1);
  }
});
