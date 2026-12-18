import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Keep the standalone bundle rooted at this project even when a lockfile
  // exists in a parent folder (for example C:\Users\<name>\package-lock.json).
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
