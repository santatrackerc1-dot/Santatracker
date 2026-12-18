import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Santa Command Center 2026",
  description: "Interactive Santa tracking dashboard. Simulated data, not official NORAD tracking.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#050b1a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
