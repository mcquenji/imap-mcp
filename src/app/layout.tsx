import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IMAP MCP",
  description: "Self-hosted remote MCP server for multi-account IMAP/SMTP",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
