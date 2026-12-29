import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Familjen_Grotesk } from "next/font/google";
import { site } from "@/lib/content";
import "./globals.css";

const display = Bagel_Fat_One({ weight: "400", subsets: ["latin"], variable: "--display" });
const text = Familjen_Grotesk({ subsets: ["latin"], variable: "--text" });

export const metadata: Metadata = {
  title: `${site.nom}, ${site.metier.toLowerCase()}`,
  description: site.description,
};
export const viewport: Viewport = { themeColor: "#1637E8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${display.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
