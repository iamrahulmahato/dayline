import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/today",
    name: "Dayline",
    short_name: "Dayline",
    description: "Your whole day on one line. Plans your day and reminds you until each task is done.",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#fbfaf7",
    theme_color: "#fbfaf7",
    categories: ["productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today", url: "/today", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Timeline", url: "/timeline", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Upcoming", url: "/upcoming", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
