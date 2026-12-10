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
      includeAssets: ["icons/apple-touch-icon.png"],
      manifest: {
        name: "Szentóra",
        short_name: "Szentóra",
        description:
          "Imaóra: teljes képernyős óra a napi olvasmányokkal és élő szentségimádással.",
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
        // Readings caching lands with ADR-0002; the shell is all that is precached today.
      },
    }),
  ],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
