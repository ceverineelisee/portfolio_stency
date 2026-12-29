import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Familjen_Grotesk } from "next/font/google";
import { site } from "@/lib/content";
import "./globals.css";

const display = Bagel_Fat_One({ weight: "400", subsets: ["latin"], variable: "--display" });
const text = Familjen_Grotesk({ subsets: ["latin"], variable: "--text" });

const title = `${site.nom}, ${site.metier.toLowerCase()}`;
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title,
  description: site.description,
  authors: [{ name: "Nkoukou Ndzogo Cevérine-Elisée" }],
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "fr_FR", url: "/", siteName: site.nom, title, description: site.description },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#1637E8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${display.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
