import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Para el hosting con cPanel (Namecheap) se genera un servidor autónomo: BUILD_STANDALONE=1 pnpm build
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  experimental: {
    // Permite subir fotos de producto de hasta ~5 MB desde el backoffice.
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
