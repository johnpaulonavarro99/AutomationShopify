import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "License Key Dispenser — Admin Dashboard",
  description:
    "Automated Shopify Windows 10 Pro OEM license key dispenser and inventory dashboard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
