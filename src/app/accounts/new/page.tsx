import Link from "next/link";
import { AccountForm } from "@/components/AccountForm";
import { GmailQuickAdd } from "@/components/GmailQuickAdd";

export default function NewAccountPage() {
  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Link href="/accounts" className="muted">
          ← Back
        </Link>
      </div>
      <h2 style={{ marginBottom: 24 }}>New email account</h2>
      <GmailQuickAdd />
      <h3 style={{ margin: "32px 0 16px" }}>Other provider or custom settings</h3>
      <AccountForm mode="create" />
    </div>
  );
}
