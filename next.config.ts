import os from "node:os";
import type { NextConfig } from "next";

// Demo από το κινητό στο ίδιο Wi-Fi (scripts/phone-https.mjs): ο dev server δέχεται και τις ΤΟΠΙΚΕΣ IP
// αυτού του υπολογιστή (μόνο αυτές, όχι όποιον origin). Δεν επηρεάζει το production.
const lanHosts = Object.values(os.networkInterfaces())
  .flat()
  .filter((a) => a && a.family === "IPv4" && !a.internal)
  .map((a) => a!.address);

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  allowedDevOrigins: lanHosts,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
