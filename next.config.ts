import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Fast jede Seite ist nutzerbezogen (Login-Cookie) und wird pro Request
  // gerendert. Cache Components bringt hier wenig, kostet aber Komplexität.
  // Wir aktivieren es bei Bedarf später gezielt.
  cacheComponents: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        // Service Worker nie aus dem Cache – sonst kommen Änderungen nicht an
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  experimental: {
    // Loader (Tailwind/PostCSS) in Worker-Threads statt Kindprozessen ausführen.
    // Die Kindprozesse sprechen über eine lokale TCP-Verbindung (127.0.0.1) mit
    // Next.js – die blockiert die Build-Umgebung von Hostinger (ECONNREFUSED).
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
