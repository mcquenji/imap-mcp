"use client";

import { useCallback, useEffect, useState } from "react";

type Calendar = {
  url: string;
  displayName: string | null;
  color: string | null;
  components: string[];
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; calendars: Calendar[] };

const sameUrl = (a: string, b: string) =>
  a.replace(/\/+$/, "") === b.replace(/\/+$/, "");

// Servers may leave the component list out, so only an explicit list without
// VEVENT means that the calendar cannot hold events.
const holdsEvents = (c: Calendar) =>
  c.components.length === 0 || c.components.includes("VEVENT");

export function CalendarExposurePicker({
  accountId,
  value,
  onChange,
}: {
  accountId: string;
  value: string[] | null;
  onChange: (value: string[] | null) => void;
}) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const res = await fetch(`/api/calendar-accounts/${accountId}/calendars`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setState({ status: "done", calendars: body.calendars });
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const calendars = state.status === "done" ? state.calendars : [];
  const missing =
    state.status === "done"
      ? (value ?? []).filter((u) => !calendars.some((c) => sameUrl(c.url, u)))
      : [];

  function toggle(url: string, checked: boolean) {
    const others = (value ?? []).filter((u) => !sameUrl(u, url));
    onChange(checked ? [...others, url] : others);
  }

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginBottom: 8 }}>Exposed calendars</h3>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        MCP clients can only see and change the calendars exposed here.
      </p>
      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={value === null}
          disabled={value === null && state.status !== "done"}
          onChange={(e) =>
            onChange(e.target.checked ? null : calendars.filter(holdsEvents).map((c) => c.url))
          }
        />
        Expose all calendars, including ones added later
      </label>

      {state.status === "loading" && (
        <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>
          <span className="spinner" /> Loading calendars…
        </p>
      )}
      {state.status === "error" && (
        <div className="alert alert-error" style={{ marginTop: 12 }}>
          Could not load the calendars: {state.message}{" "}
          <button type="button" className="btn btn-sm" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      {state.status === "done" && (
        <div className="stack stack-sm" style={{ marginTop: 12, paddingLeft: 24 }}>
          {calendars.map((c) => (
            <label key={c.url} className="checkbox-row">
              <input
                type="checkbox"
                disabled={value === null}
                checked={value === null || value.some((u) => sameUrl(u, c.url))}
                onChange={(e) => toggle(c.url, e.target.checked)}
              />
              {c.color && (
                <span
                  aria-hidden
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: c.color,
                    flexShrink: 0,
                  }}
                />
              )}
              {c.displayName || c.url}
              {!holdsEvents(c) && <span className="badge badge-muted">no events, tasks only</span>}
            </label>
          ))}
          {missing.map((url) => (
            <label key={url} className="checkbox-row">
              <input type="checkbox" checked onChange={() => toggle(url, false)} />
              <span style={{ overflowWrap: "anywhere" }}>{url}</span>
              <span className="badge badge-danger">not found</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
