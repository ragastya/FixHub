import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PwaSetup } from "@/components/PwaSetup";
import { AppSplash } from "@/components/AppSplash";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#060b16",
};

const portal = process.env.NEXT_PUBLIC_FIXHUB_PORTAL;
const faviconPath =
  portal === "PARTNER"
    ? "/icons/partner-192.png?v=2"
    : portal === "ADMIN"
    ? "/icons/admin-192.png?v=2"
    : "/icons/customer-192.png?v=2";

export const metadata: Metadata = {
  title:
    portal === "PARTNER"
      ? "FixHub Mitra — Partner & B2B Workspace"
      : portal === "ADMIN"
      ? "FixHub Admin — Curation & Governance"
      : "FixHub — Servis Gadget Tanpa Was-Was | Smart Repair Ecosystem",
  description:
    "Platform servis gadget & laptop terpercaya dengan AI Smart Pre-Diagnostics, Digital Component Seal, Pembayaran Escrow, E-Warranty, dan B2B Sparepart Hub.",
  icons: {
    icon: [{ url: faviconPath, type: "image/png" }],
    shortcut: [faviconPath],
    apple: [faviconPath],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title:
      portal === "PARTNER"
        ? "FixHub Mitra"
        : portal === "ADMIN"
        ? "FixHub Admin"
        : "FixHub",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#060b16] text-slate-100">
        <Suspense fallback={null}>
          <AppSplash />
        </Suspense>
        <Suspense fallback={<div className="h-16 border-b border-slate-800/80 bg-[#060b16]" />}>
          <Navbar />
        </Suspense>
        <main className="flex-1">{children}</main>
        <Footer />
        <PwaSetup />
      </body>
    </html>
  );
}
