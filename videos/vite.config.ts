import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Vorläufig unter https://martschwz.github.io/gesundheit/videos/ (wird mit der Gesundheits-App veröffentlicht).
// Bei einem Umzug in ein eigenes Repo nur BASE ändern.
const BASE = "/gesundheit/videos/";

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg"],
      manifest: {
        id: BASE,
        name: "Videos",
        short_name: "Videos",
        description: "Abos, Merkliste und Gesehen – deine YouTube-Videos im Griff.",
        lang: "de",
        start_url: BASE,
        scope: BASE,
        display: "standalone",
        background_color: "#f5f3f8",
        theme_color: "#5b3a8c",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        // Teilen aus der YouTube-App: „Teilen“ → „Videos“ legt das Video auf die Merkliste.
        share_target: { action: BASE, method: "GET", params: { title: "title", text: "text", url: "url" } },
      } as never,
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        navigateFallback: BASE + "index.html",
      },
    }),
  ],
  test: { environment: "node" },
} as never);
