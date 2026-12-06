import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LP Performance Dashboard",
  description:
    "Landing page campaign tracker & GTmetrix-style performance dashboard",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full bg-[#05070a] text-slate-100 font-sans">
        {children}
      </body>
    </html>
  );
}
