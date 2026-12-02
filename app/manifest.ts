import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/constants";

// PWA manifest. Spec §9.4.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME} – Data Portal`,
    short_name: APP_NAME,
    description: "Customer visit & retention portal",
    start_url: "/",
    display: "standalone",
    background_color: "#F6EFE6",
    theme_color: "#3B2A20",
    icons: [
      { src: "/icons/icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "maskable" },
      { src: "/icons/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
