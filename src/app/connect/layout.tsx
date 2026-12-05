import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";
import { requireBrowserSession } from "@/lib/auth/user";

export default async function ConnectLayout({ children }: { children: React.ReactNode }) {
  await requireBrowserSession("/connect");
  return (
    <div className="container">
      <nav className="topnav">
        <Link href="/" className="topnav-brand">
          <span className="topnav-logo">@</span>
          <span>IMAP MCP</span>
        </Link>
        <div className="topnav-links">
          <Link href="/accounts" className="btn btn-ghost btn-sm">
            My accounts
          </Link>
          <Link href="/connect" className="btn btn-ghost btn-sm">
            Connect to Claude
          </Link>
          <SignOutButton />
        </div>
      </nav>
      {children}
    </div>
  );
}
