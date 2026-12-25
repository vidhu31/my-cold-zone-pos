import type { Metadata, Viewport } from "next";
import { TabletAppShell } from "@/components/pwa/tablet-app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Cold Zone — Tablet POS & Shop Management",
  description: "Tablet-ready POS billing, stock, and staff management for My Cold Zone.",
  applicationName: "My Cold Zone POS",
  appleWebApp: {
    capable: true,
    title: "My Cold Zone",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0f4c81",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans">
        <TabletAppShell />
        {children}
      </body>
    </html>
  );
}
