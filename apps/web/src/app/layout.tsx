import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "open-astra — Digital Product Passports",
  description: "Open-source platform for Digital Product Passports (IEC 63278 AAS)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
