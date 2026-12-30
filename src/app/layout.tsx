import type { Metadata, Viewport } from "next";
import "./globals.css";
import { creatorDisplayFont } from "./fonts";
export const metadata: Metadata = {
  title: { default: "co:mondi – Die Verbindung zwischen Welten", template: "%s" },
  description:
    "Agile Unternehmensberatung in München und Stuttgart. Projektmanagement, Transformation, Change und KI im Arbeitsalltag.",
  icons: { icon: "/comondi/favicon.svg" },
  referrer: "strict-origin-when-cross-origin",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#060a15" };
// The root layout reads no request data (no headers(), no cookies()), so public pages are prerendered and served from
// the CDN. English pages set their document language on the page (DocumentLanguage), the CMS and the members area
// through AdminLanguageProvider. tests/static-public-pages.test.ts keeps it that way.
// Fonts are preloaded by the pages (src/lib/font-preload.ts), not here: each page preloads only the faces it shows.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={creatorDisplayFont.variable}>
      <body>{children}</body>
    </html>
  );
}
