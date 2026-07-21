import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { CookieBanner } from "@/components/cookie-banner";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "Boekenfun",
  description: "Maak je eigen top 10 boekenlijstjes en laat bezoekers stemmen op hun favorieten.",
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl" suppressHydrationWarning>
      <body className={`${geistSans.className} antialiased`}>
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
