import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Permite subir fotos de producto de hasta ~5 MB desde el backoffice.
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
