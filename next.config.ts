import type { NextConfig } from "next";

const config: NextConfig = {
  // Alleen voor het Docker-image: een map met precies wat de server nodig heeft.
  output: process.env.STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
  serverExternalPackages: ["pg"],
  // Voortgangsfoto's en GPX-bestanden gaan via server actions.
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "8mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default config;
