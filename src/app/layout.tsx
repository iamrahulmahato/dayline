import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { MotionProvider } from "@/components/motion-provider";
import { ServiceWorkerRegistration } from "@/components/service-worker";
import { appUrl } from "@/lib/server/env";
import { AUTHOR, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import { TIMELINE_SCROLL_SCRIPT } from "@/lib/timeline-scroll";
import "./globals.css";

const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
// One heavy weight for titles and big numbers.
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: "800",
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "Dayline", template: "%s · Dayline" },
  description: SITE_DESCRIPTION,
  applicationName: "Dayline",
  authors: [AUTHOR],
  creator: AUTHOR.name,
  keywords: ["to-do list", "todo app", "day planner", "daily planner", "task reminders", "reminder app", "productivity"],
  category: "productivity",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  appleWebApp: { capable: true, title: "Dayline", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: "website",
    siteName: "Dayline",
    locale: "en_GB",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e0f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TIMELINE_SCROLL_SCRIPT }} />
      </head>
      <body>
        <MotionProvider>{children}</MotionProvider>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
