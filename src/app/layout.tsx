import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { MotionProvider } from "@/components/motion-provider";
import { ServiceWorkerRegistration } from "@/components/service-worker";
import { appUrl } from "@/lib/server/env";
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

const description =
  "Dayline puts your whole day on one glowing line. It plans your free time, reminds you until each task is done, and works with your phone's calendar offline.";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "Dayline", template: "%s · Dayline" },
  description,
  applicationName: "Dayline",
  appleWebApp: { capable: true, title: "Dayline", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    type: "website",
    siteName: "Dayline",
    title: "Dayline",
    description,
  },
  twitter: { card: "summary_large_image", title: "Dayline", description },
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
