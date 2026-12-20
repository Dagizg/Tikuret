import type { Metadata } from "next";
import { AdminGate } from "./components/admin-gate";
import "./globals.css";

const adminBasePath = process.env.NEXT_PUBLIC_ADMIN_BASE_PATH?.trim() || "/admin";

export const metadata: Metadata = {
  title: "Tikuret CMS",
  description: "Content management for Tikuret",
  icons: {
    icon: `${adminBasePath}/tikuret-logo.svg`,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning><AdminGate>{children}</AdminGate></body>
    </html>
  );
}
