"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseGmailCredentials, type GmailCredentials } from "@/lib/gmail";

type Row = GmailCredentials & {
  key: number;
  status: "idle" | "saving" | "added";
  error: string | null;
};

export function GmailQuickAdd() {
  const router = useRouter();
  const nextKey = useRef(1);
  const [rows, setRows] = useState<Row[]>([
    { key: 0, email: "", appPassword: "", status: "idle", error: null },
  ]);
  const [submitting, setSubmitting] = useState(false);

  function newRow(credentials: GmailCredentials = { email: "", appPassword: "" }): Row {
    return { key: nextKey.current++, ...credentials, status: "idle", error: null };
  }

  function patchRow(key: number, patch: Partial<Row>) {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function handlePaste(e: React.ClipboardEvent, key: number) {
    const pairs = parseGmailCredentials(e.clipboardData.getData("text"));
    if (!pairs) return;
    e.preventDefault();
    const pasted = pairs.map(newRow);
    // The pasted accounts replace the row they were pasted into.
    setRows((current) => current.flatMap((r) => (r.key === key ? pasted : [r])));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    let allAdded = true;
    // One at a time: the first account a user adds becomes their default.
    for (const row of rows) {
      if (row.status === "added") continue;
      patchRow(row.key, { status: "saving", error: null });
      try {
        const res = await fetch("/api/accounts/gmail", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: row.email, appPassword: row.appPassword }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `HTTP ${res.status}`);
        }
        patchRow(row.key, { status: "added", appPassword: "" });
      } catch (err) {
        allAdded = false;
        patchRow(row.key, {
          status: "idle",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    setSubmitting(false);
    router.refresh();
    if (allAdded) router.push("/accounts");
  }

  const pending = rows.filter((r) => r.status !== "added").length;

  return (
    <form className="card" onSubmit={submit}>
      <h3 style={{ marginBottom: 8 }}>Gmail / Google Workspace</h3>
      <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
        Create an{" "}
        <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
          app password
        </a>{" "}
        for each account (requires 2-Step Verification). To add several at once, paste one email
        and app password per line into any field.
      </p>

      <div className="stack">
        {rows.map((row, i) => {
          const locked = submitting || row.status === "added";
          const n = rows.length > 1 ? ` ${i + 1}` : "";
          return (
            <div key={row.key} className="stack stack-sm">
              <div className="row">
                <input
                  className="input"
                  style={{ flex: "1 1 220px", width: "auto" }}
                  type="email"
                  aria-label={`Gmail address${n}`}
                  placeholder="you@gmail.com"
                  value={row.email}
                  onChange={(e) => patchRow(row.key, { email: e.target.value })}
                  onPaste={(e) => handlePaste(e, row.key)}
                  autoComplete="off"
                  disabled={locked}
                  required
                />
                {row.status === "added" ? (
                  <span className="badge badge-success">✓ Added</span>
                ) : (
                  <input
                    className="input"
                    style={{ flex: "1 1 180px", width: "auto" }}
                    type="password"
                    aria-label={`App password${n}`}
                    placeholder="App password"
                    value={row.appPassword}
                    onChange={(e) => patchRow(row.key, { appPassword: e.target.value })}
                    onPaste={(e) => handlePaste(e, row.key)}
                    autoComplete="new-password"
                    disabled={locked}
                    required
                  />
                )}
                {row.status === "saving" && (
                  <span className="badge badge-muted" role="status">
                    <span className="spinner" /> Checking…
                  </span>
                )}
                {rows.length > 1 && !locked && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    aria-label={`Remove account${n}`}
                    onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                  >
                    ✕
                  </button>
                )}
              </div>
              {row.error && (
                <div className="alert alert-error" role="alert">
                  {row.error}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="row" style={{ marginTop: 16 }}>
        <button type="submit" className="btn btn-primary" disabled={submitting || pending === 0}>
          {submitting ? "Checking and saving…" : pending > 1 ? `Add ${pending} accounts` : "Add account"}
        </button>
        <button
          type="button"
          className="btn"
          disabled={submitting}
          onClick={() => setRows((current) => [...current, newRow()])}
        >
          + Another Gmail
        </button>
      </div>
    </form>
  );
}
