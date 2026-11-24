import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OpenNext для Cloudflare Workers сам собирает .open-next/ — standalone-вывод не нужен.
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // На Cloudflare Workers нет нативного биндинга sharp; next/image в приложении
  // не используется, поэтому оптимизация отключена (иначе сборка пытается грузить sharp).
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
