/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.png", "apple-touch-icon.png"],
      manifest: {
        name: "Floripa 2027",
        short_name: "Floripa",
        lang: "es-AR",
        start_url: "/",
        display: "standalone",
        background_color: "#00843D",
        theme_color: "#0A2A5E",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        importScripts: ["push-sw.js?v=2"], // subir el número al cambiarlo: el celular lo baja seguro,
        // Los mp3 son las frases del diccionario: se escuchan sin señal.
        globPatterns: ["**/*.{js,css,html,mp3}", "**/floripa-cel-*.webp", "dibujos/*.svg"],
        // La app abre sin señal: el shell queda precacheado y los datos
        // salen de la caché persistida de TanStack Query, no del SW.
        navigateFallback: "/index.html",
        runtimeCaching: [
          {
            // La foto de la portada: cada pantalla baja solo su tamaño y queda para abrir sin señal.
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.endsWith(".webp"),
            handler: "CacheFirst",
            options: { cacheName: "fotos", expiration: { maxEntries: 4 } },
          },
          {
            urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com",
            handler: "CacheFirst",
            options: { cacheName: "fonts", expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
        ],
      },
    }),
  ],
  test: { environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"] },
});
