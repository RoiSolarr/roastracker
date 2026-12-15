import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ROAS and Cash Tracker",
  description: "Ad spend, revenue booked and cash actually collected, by campaign.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
