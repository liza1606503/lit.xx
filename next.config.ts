import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Полностью статическая сборка для GitHub Pages.
  // Сайт живет по адресу https://liza1606503.github.io/lit.xx/
  output: "export",

  // Проектный сайт github.io/lit.xx/ — все внутренние пути префиксятся /lit.xx.
  // Next.js сам подставляет basePath в <Link>, next/router и статику.
  basePath: "/lit.xx",

  // Нужен клиентскому коду для запросов к статическим данным вне /_next
  // (например, к снимку рейтинга /lit.xx/data/leaderboard.json).
  env: {
    NEXT_PUBLIC_BASE_PATH: "/lit.xx",
  },

  // GitHub Pages требует index.html в каждой папке маршрута (/feed/index.html и т.д.).
  trailingSlash: true,

  // next/image в приложении не используется; оптимизация отключена
  // (на GitHub Pages нет серверной обработки изображений и sharp не нужен).
  images: {
    unoptimized: true,
  },

  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
