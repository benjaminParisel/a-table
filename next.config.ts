import type { NextConfig } from "next";

// Les images de recettes sont servies par notre propre app (/api/images/...),
// même origine : pas besoin de remotePatterns.
const nextConfig: NextConfig = {};

export default nextConfig;

import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
