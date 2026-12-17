import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Salinka Transport ERP",
  description: "Transport operations and petty cash management for Samih.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
