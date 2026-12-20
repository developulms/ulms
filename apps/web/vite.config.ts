import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      workbox: {
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/api(?:\/|$)/],
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\\.googleapis\\.com\//,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "ulms-google-font-stylesheets",
              expiration: { maxEntries: 4, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\\.gstatic\\.com\//,
            handler: "CacheFirst",
            options: {
              cacheName: "ulms-google-font-files",
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      },
      manifest: {
        name: "ULMS — University Learning Management System",
        short_name: "ULMS",
        description: "A modular university learning and administration platform.",
        theme_color: "#111827",
        background_color: "#f4f6fa",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "/ulms-icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
          { src: "/ulms-icon.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" },
          { src: "/ulms-icon-maskable-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" }
        ]
      }
    })
  ],
  server: { port: 5173 }
});
