/// <reference types="vitest/config" />
/// <reference types="node" />
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/apple-touch-icon.png", "fonts/OFL.txt"],
      manifest: {
        name: "Szentóra",
        short_name: "Szentóra",
        description: "Imaóra: teljes képernyős óra a napi olvasmányokkal és élő szentségimádással.",
        lang: "hu",
        start_url: base,
        scope: base,
        display: "standalone",
        orientation: "portrait",
        background_color: "#08080a",
        theme_color: "#08080a",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,woff2}"],
        navigateFallback: `${base}index.html`,
        runtimeCaching: [
          {
            // ADR-0002: a live day file always beats a cached one, yet a cold
            // offline launch still has something to paint. Only a 200 is
            // stored: upstream answers a day it has not published with a 404
            // HTML page, which must never end up in the cache.
            urlPattern:
              /^https:\/\/szentjozsefhackathon\.github\.io\/napi-lelki-batyu\/\d{4}-\d{2}-\d{2}\.json$/,
            handler: "NetworkFirst",
            options: {
              cacheName: "readings",
              networkTimeoutSeconds: 3,
              expiration: {
                maxAgeSeconds: 60 * 60 * 24 * 7,
                maxEntries: 30,
              },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
