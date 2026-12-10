import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Permanent_Marker, Source_Serif_4, Space_Mono, Vazirmatn } from "next/font/google";

import "./globals.css";
import { AppFrame } from "@/components/app-frame";
import { Providers } from "@/components/providers";
import { SITE_LINE, SITE_NAME, SITE_TAGLINE } from "@/lib/config";

// Big Shoulders for the calendar's printed numbers and headings, Source Serif 4 to read, Permanent Marker for
// what is written on the calendar by hand, Space Mono for hashes and amounts, and Vazirmatn for every Persian line.
const shoulders = Big_Shoulders({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-shoulders", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-serif4", display: "swap" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-marker", display: "swap" });
const mono = Space_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-space-mono", display: "swap" });
const vazir = Vazirmatn({ subsets: ["arabic", "latin"], weight: ["400", "700"], variable: "--font-vazir", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${SITE_NAME}: write every day, or your stake goes to a cause`, template: `%s · ${SITE_NAME}` },
  description: SITE_LINE,
  applicationName: SITE_NAME,
  openGraph: { title: SITE_NAME, description: SITE_TAGLINE },
};

export const viewport: Viewport = { themeColor: "#c8321f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${shoulders.variable} ${serif.variable} ${marker.variable} ${mono.variable} ${vazir.variable} antialiased`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-paper focus:px-3 focus:py-2">
          Skip to the calendar
        </a>
        <Providers>
          <AppFrame>{children}</AppFrame>
        </Providers>
      </body>
    </html>
  );
}
