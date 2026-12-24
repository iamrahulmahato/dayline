import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/server/env";

// Only the home page. The other pages are the app and its sign-in.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: appUrl() }];
}
