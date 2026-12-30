import type { MetadataRoute } from "next";

// Static export: build the manifest once at build time (no server).
export const dynamic = "force-static";

/**
 * "Add to Home Screen" → the shop opens like an app: its own icon + name, full screen without the
 * browser bar (Android Chrome reads this file; iPhone Safari uses the apple-touch-icon + appleWebApp
 * settings in app/layout.tsx).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Whose Flower",
    short_name: "Whose Flower",
    description: "ເບິ່ງແບບຊໍ່ດອກໄມ້ ກະຕ່າ ແລະ ພວງມາລາຂອງຮ້ານ ແລ້ວທັກຮ້ານເພື່ອສັ່ງໄດ້ເລີຍ",
    lang: "lo",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f4ee",
    theme_color: "#c23659",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      // Android may crop icons into a circle: this one keeps the logo inside the safe zone.
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
