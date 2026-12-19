import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const plusJakarta = localFont({
  src: "./fonts/PlusJakartaSans.ttf",
  variable: "--font-sans-loaded",
  weight: "200 800",
  display: "swap"
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono.ttf",
  variable: "--font-mono-loaded",
  weight: "100 800",
  display: "swap"
});

export const metadata: Metadata = {
  title: "katori · Complete your plate",
  description:
    "Independent student prototype for Swiggy Food for Thought Challenge 2.0. Simulated hostel dinner side reservations at Delhi Technological University."
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFFFF"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
