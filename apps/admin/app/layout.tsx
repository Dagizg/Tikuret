import type { Metadata } from "next";
import { AdminGate } from "./components/admin-gate";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tikuret CMS",
  description: "Content management for Tikuret",
  icons: {
    icon: "/tikuret-logo.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning><AdminGate>{children}</AdminGate></body>
    </html>
  );
}
