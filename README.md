# imap-mcp

> Self-hosted remote **MCP server** that lets an AI (Claude, etc.) read, search and send email through **multiple IMAP/SMTP accounts**, and read/write the user's calendar through **CalDAV** — authenticated via **ZITADEL**.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Built with Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![MCP](https://img.shields.io/badge/Model%20Context%20Protocol-2025--06--18-green)](https://modelcontextprotocol.io)

![screenshot.png](ressources/screenshot.png)

---

## Why

MCP clients (Claude Desktop, Claude.ai, …) can talk to remote servers, but none of them ship with a way to plug **your own** IMAP/SMTP and CalDAV accounts securely. Shoving raw credentials into a client config or shipping them to a third-party SaaS is a non-starter for anything serious.

`imap-mcp` is a tiny, self-hosted Next.js app that:

- authenticates **humans** with ZITADEL over OpenID Connect,
- authenticates **MCP clients** with OAuth 2.1 (PKCE + Dynamic Client Registration),
- stores an **arbitrary number of IMAP/SMTP and CalDAV accounts** per user, encrypted at rest (AES-256-GCM),
- exposes those accounts to any MCP client through a clean set of tools — emails *and* calendar.

One container, one domain, your server, your keys.

## Features

- 🔐 **ZITADEL** for user auth — you manage users, not us
- 🔑 **OAuth 2.1** (Authorization Code + PKCE) with **Dynamic Client Registration** (RFC 7591)
- 📬 Unlimited IMAP/SMTP accounts per user, each with its own **HTML signature** (Tiptap editor, DOMPurify-sanitized)
- 🗓️ Unlimited **CalDAV calendar accounts** per user — list/read/create/update/delete events and find free slots, fully timezone-aware (TZID + DST-correct recurrences). Choose per account which calendars MCP clients can use
- 🔒 Credentials encrypted with **AES-256-GCM**; OAuth tokens stored as **SHA-256** hashes only
- 🧰 **27 MCP tools**: 19 email tools (list/read/search/send/reply/flag/move/folder ops) + 8 calendar tools (`list_calendar_accounts`, `list_calendars`, `list_events`, `get_event`, `create_event`, `update_event`, `delete_event`, `find_free_slots`)
- 🧪 **Test connection from the list** (IMAP `NOOP` + SMTP `VERIFY`, CalDAV principal-discovery) with per-account status badges and actionable error hints
- 📨 **Quick Gmail setup** — add one or several Gmail accounts with just an email address and app password
- ⚡ **Provider presets** on account creation: Gmail, Outlook / Microsoft 365, iCloud, Yahoo, Fastmail, OVH for email — iCloud, Fastmail, Nextcloud, OVH, Baïkal/generic for calendars
- ⚠️ **Live port/SSL consistency warnings** — catches the `wrong version number` trap before it happens
- 🎯 **`/connect` guide** with tabbed, copy-to-clipboard setup instructions for **Claude.ai** (web), **Claude Desktop** and **Claude Code**
- 🎨 Polished UI: light/dark, hero homepage, status badges, shadows, focus rings
- 🐳 Ships as a 2-service `docker-compose` (Postgres + app)

## Architecture

```
┌─────────────────┐   OAuth 2.1 (PKCE + DCR)   ┌──────────────────────────┐
│   MCP client    │ ◀────────────────────────▶ │  /api/oauth/*            │
│ (Claude, …)     │   Bearer-auth'd JSON-RPC   │  /api/mcp   ← tools      │
└─────────────────┘                            │                          │
                                               │   Next.js 15 (App Router)│
┌─────────────────┐   ZITADEL-backed session            │   /accounts  ← web UI    │
│     Browser     │ ─────────────────────────▶ │                          │
└─────────────────┘                            └──────────────┬───────────┘
                                                              │ Drizzle
                                                        ┌─────▼─────┐
                                                        │ Postgres  │
                                                        └───────────┘
```

The Next.js app is simultaneously:

- the **OAuth Authorization Server** (issues codes and tokens),
- the **OAuth Resource Server** (validates Bearer tokens at `/api/mcp`),
- the **web UI** for users to manage their accounts.

The MCP authorization endpoint uses the browser session established through ZITADEL.

## Stack

| Concern      | Choice                                                  |
| -------------- | ------------------------------------------------------- |
| Framework      | Next.js 15 (App Router), React 19                       |
| Language       | TypeScript (strict)                                     |
| Human auth     | [Auth.js](https://authjs.dev/getting-started/providers/zitadel) and ZITADEL|
| Database       | PostgreSQL 16                                           |
| ORM            | [`drizzle-orm`](https://orm.drizzle.team)               |
| IMAP client    | [`imapflow`](https://github.com/postalsys/imapflow)     |
| SMTP client    | [`nodemailer`](https://nodemailer.com)                  |
| CalDAV client  | [`tsdav`](https://github.com/natelindev/tsdav)          |
| iCalendar      | [`ical.js`](https://github.com/kewisch/ical.js) (Mozilla) |
| MCP SDK        | [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) |
| HTML editor    | [Tiptap](https://tiptap.dev)                            |
| Sanitizer      | [`isomorphic-dompurify`](https://github.com/kkomelin/isomorphic-dompurify) |
| Transport      | **Streamable HTTP** (MCP spec 2025-06-18)               |

## Getting started

### 1. Clone & configure

```bash
git clone <your-fork> imap-mcp
cd imap-mcp
cp .env.example .env
```

In ZITADEL, create a **Web** application with **Basic** client authentication.
Register `<public-origin>/api/auth/callback/zitadel` as its redirect URI. For local
Docker development use `http://localhost:17483/api/auth/callback/zitadel` and
enable Development Mode on the ZITADEL application.

| Environment variable | Value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public app origin, such as `https://mcp.example.com` |
| `AUTH_ZITADEL_ISSUER` | Exact issuer URL from your ZITADEL discovery document |
| `AUTH_ZITADEL_ID` | Web application's client ID |
| `AUTH_ZITADEL_SECRET` | Web application's client secret |
| `SERVICE_PASSWORD_64_POSTGRES` | Coolify-generated Postgres password |
| `SERVICE_REALBASE64_32_AUTH` | Coolify-generated session secret |
| `SERVICE_REALBASE64_32_MCPMASTER` | Coolify-generated encryption key. Back it up. |

Store credentials in your deployment's environment settings or local `.env`.
For local Compose, generate the Postgres password with `openssl rand -hex 32`
and each Base64 secret separately with `openssl rand -base64 32`. When reusing
an existing volume, set the Compose variables to its current database password
and encryption key.

If you are switching an existing deployment from Clerk, keep its database and
`MCP_MASTER_KEY`. ZITADEL accounts get separate user rows keyed by issuer and
subject. Linking a ZITADEL account to existing mailbox or calendar records
requires an explicit ownership migration.

### 2. Run with Docker

```bash
docker compose up --build
```

The app applies pending migrations before starting the HTTP server. For a local
Docker deployment, open `http://localhost:17483`.

### 3. Add an email account

1. Open the app and sign in with ZITADEL.
2. Go to **`/accounts/new`**.
3. **Gmail / Google Workspace:** create an [app password](https://myaccount.google.com/apppasswords) for each account (requires 2-Step Verification), then enter the email address and app password in the Gmail card. To add several at once, paste one `email app-password` pair per line. IMAP and SMTP are checked before an account is saved, so you can skip the remaining steps.
4. **Other providers:** pick a **provider preset** (Gmail, Outlook, iCloud, Yahoo, Fastmail, OVH) to auto-fill hosts, ports and SSL flags — or fill them by hand.
5. Optionally paste/edit an HTML signature.
6. Save, then click **Test** on the account card. Both IMAP and SMTP must come back green.

### 3b. Add a calendar account (optional)

1. Go to **`/calendars/new`**.
2. Pick a preset (iCloud, Fastmail, Nextcloud, OVH, Baïkal/generic) to fill the CalDAV base URL — `tsdav` auto-discovers the principal and home calendars from there.
3. Use a provider **app password** (Apple, Fastmail, Nextcloud all expose one). Google Calendar **is not supported in v1** because Google requires OAuth 2.0 for CalDAV — see *Out of scope* below.
4. Save, then click **Test connection**: the badge shows the number of calendars discovered.
5. All calendars are exposed to MCP clients by default. To limit this, open the account with **Edit** and turn off **Expose all calendars** — see [Exposed calendars](#exposed-calendars).

### 4. Connect your MCP client

Every signed-in user has a built-in guide at **`/connect`** with tabbed setup instructions
and copy-to-clipboard snippets for the three major Claude surfaces:

#### Claude.ai (web)

1. Open **Settings → Connectors → Add custom connector**.
2. Paste `https://<your-domain>/api/mcp`.
3. Sign in with ZITADEL in the popup.

#### Claude Desktop

Merge into `~/Library/Application Support/Claude/claude_desktop_config.json`
(or the equivalent on Windows/Linux):

```json
{
  "mcpServers": {
    "email-mcp": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://<your-domain>/api/mcp"]
    }
  }
}
```

Restart the app; the OAuth browser flow launches on first use. Requires Node ≥ 18.

#### Claude Code

```bash
claude mcp add --transport http email-mcp https://<your-domain>/api/mcp
```

Then type `/mcp` in a session — the first tool call triggers OAuth.

#### Under the hood

The client will:

1. `GET /.well-known/oauth-protected-resource` — discover the auth server,
2. `POST /api/oauth/register` — auto-register itself,
3. open `/api/oauth/authorize` in a browser — you sign in with ZITADEL,
4. `POST /api/oauth/token` — exchange the code for an access token,
5. call `/api/mcp` with `Authorization: Bearer …`.

All of this is handled transparently by conformant MCP clients.

## Troubleshooting

### SMTP test fails with `tls_validate_record_header:wrong version number`

Port/SSL mismatch. The form now warns about this live, and the accounts list surfaces a
hint when the test fails. Use one of:

| Port | SSL/TLS checkbox | Meaning              |
| ---- | ---------------- | -------------------- |
| 465  | ✅ on            | Implicit TLS         |
| 587  | ❌ off           | STARTTLS upgrade     |
| 25   | ❌ off           | Plain (discouraged)  |

### Microsoft 365 test fails with `Login is disabled` or `535 5.7.139`

Exchange Online does not accept passwords for IMAP, so the Outlook / Microsoft 365
preset cannot connect. See [Microsoft 365 accounts](docs/microsoft-365.md) for the
cause, how to check your organization's policy, and alternatives.

### Build and runtime configuration

The Dockerfile sets a placeholder `DATABASE_URL` for the build and receives
`NEXT_PUBLIC_APP_URL` as a build argument. Docker Compose uses that origin for
`AUTH_URL` at runtime.

## MCP tools

### Reading & searching

| Tool              | Purpose                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| `list_accounts`   | List the current user's configured accounts                             |
| `list_folders`    | IMAP `LIST` — all mailboxes for a given account                         |
| `list_messages`   | Headers of the N most recent messages in a folder (with filters)        |
| `get_message`     | Full message: headers, text, HTML, attachments metadata (with indexes)  |
| `get_thread`      | Full conversation around a message; Gmail X-GM-THRID fast-path + RFC 5322 References fallback. `cross_folder=true` scans every mailbox. |
| `search_messages` | IMAP `SEARCH` by `from`, `to`, `subject`, `body`, date ranges, unread   |
| `get_attachment`  | Return a signed 15-minute HTTPS download URL for an attachment (file never persisted on the MCP server). Images are also previewed inline. `inline_blob=true` opts into returning the raw base64 as an embedded MCP resource. |

### Sending

| Tool              | Purpose                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| `send_message`    | Send via the account's SMTP, appending the HTML signature and base64 attachments; the sent copy is IMAP-appended to the Sent folder (skipped on Gmail, which saves it automatically). |
| `reply_message`   | Reply preserving `In-Reply-To` / `References`; same Sent-folder behavior as `send_message`. |

### Flags & triage

| Tool              | Purpose                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| `mark_read`       | Add `\Seen` to one or more UIDs                                         |
| `mark_unread`     | Remove `\Seen`                                                          |
| `flag_messages`   | Add `\Flagged` (the star/favorite)                                      |
| `unflag_messages` | Remove `\Flagged`                                                       |
| `set_flags`       | Add and/or remove arbitrary IMAP flags (`\Answered`, `$Important`, labels…) |

### Mailbox operations

| Tool              | Purpose                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| `move_messages`   | Move UIDs from one folder to another                                    |
| `copy_messages`   | Copy UIDs to another folder without removing the original               |
| `delete_messages` | Move to Trash by default; `permanent: true` expunges                    |
| `create_folder`   | Create a new IMAP mailbox (supports hierarchical paths)                 |
| `rename_folder`   | Rename or reparent a mailbox                                            |
| `delete_folder`   | Delete a mailbox (INBOX is rejected)                                    |

### Calendar (CalDAV)

| Tool                     | Purpose                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| `list_calendar_accounts` | List the user's CalDAV accounts (independent of email accounts)         |
| `list_calendars`         | List the [exposed](#exposed-calendars) calendar collections of an account (returns `url` for each) |
| `list_events`            | Events in a window. Returns `etag` for optimistic concurrency, `tz`, `startLocal`/`endLocal` and the raw `RRULE`. Pass `expand_recurring=true` to also receive expanded `occurrences[]`. |
| `get_event`              | Fetch a single event (parsed + raw iCal)                                |
| `create_event`           | Create an event. Optional `tz` (IANA name) anchors it to a real timezone — recurrences then survive DST correctly. Optional `reminders` set alerts. |
| `update_event`           | Patch an event. Requires the `etag` from list/get; a stale etag returns 412. `tz=null` re-anchors to UTC. `reminders` replaces or clears the alerts, see [Reminders](#reminders-calendar). On a recurring event it changes the series, not individually changed occurrences. |
| `delete_event`           | Delete an event by URL. Pass `etag` for safe optimistic deletion.       |
| `find_free_slots`        | Find free intervals across one or more calendars, with optional working-hours filter (DST-correct in the working-hours tz). |

The authenticated user's ID is always injected from the OAuth token — tools never accept it as an argument, so a client cannot impersonate another user.

### Exposed calendars

Each calendar account exposes either all of its calendars, including ones added later (default), or only the ones selected on its **Edit** page. Hidden calendars are left out of `list_calendars`, and every other calendar tool refuses them and their events, even when the client already knows the URL.

The selection is stored by calendar URL. If you point the account at another server or user, select the calendars again; until then none are exposed.

### Timezones (calendar)

Every event response carries:

- `start` / `end` — UTC ISO 8601 (always present).
- `startLocal` / `endLocal` — wall-clock string when the event has a `TZID`, otherwise `null`.
- `tz` — IANA timezone name (e.g. `Europe/Paris`) when the event has a `TZID`, otherwise `null` (UTC-stored event).

When creating or updating an event you can:

- **Omit `tz`** → the event is stored in UTC (`Z`). Simplest, correct for one-off events whose moment-in-time is what matters.
- **Pass `tz` (IANA name)** → the event is stored with `DTSTART;TZID=<iana>:<local-time>`. `start`/`end` may be either a *floating* local time (`"2026-05-01T10:00:00"`, interpreted in `tz`) or a zoned/UTC ISO (`"…Z"` or `"…+02:00"`, converted to `tz` local time before storage). This is what you want for recurring events ("every Tuesday at 10:00 Paris time"): each occurrence is reconverted from local to UTC independently, so DST transitions stay correct.

Internals: `src/lib/caldav-tz.ts` uses `Intl.DateTimeFormat` to compute the offset of any IANA zone at any UTC instant — no `tzdata` bundle, no ical.js `TimezoneService` registration. The CalDAV write path emits `TZID=<iana>` without an inline `VTIMEZONE` block; iCloud, Fastmail, Nextcloud and Baïkal accept this. Strict servers that require `VTIMEZONE` will reject those events — fall back to omitting `tz` (UTC mode) until a follow-up adds VTIMEZONE generation.

### Reminders (calendar)

`create_event` and `update_event` accept `reminders`, a list of `{ minutes_before, action? }`. `minutes_before` is 0 to 40320 (28 days) and counts back from the start of the event. All-day events start at 00:00, so `900` alerts at 09:00 the day before. `action` is `DISPLAY` (default), `EMAIL` or `AUDIO`.

On `update_event`:

- **Omit `reminders`** → existing alarms stay as they are.
- **Pass a list** → it replaces all existing alarms. To add or change one alarm, read the current ones from the raw iCal of `get_event` and pass the full list. Alarms that `reminders` cannot express (after the start, at an absolute time, location-based) are lost.
- **Pass `[]` or `null`** → all alarms are removed.

For recurring events, `update_event` patches the series master. Occurrences that were changed individually are stored as separate `VEVENT`s with a `RECURRENCE-ID` and keep their own alarms, and you cannot choose one of them as the target. Only when the calendar object has no master (e.g. an invitation to single occurrences) is its first `VEVENT` patched instead.

## Local development

For `npm run dev`, set both `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to
`http://localhost:3000`. Register the corresponding
`http://localhost:3000/api/auth/callback/zitadel` callback in ZITADEL.
Set `AUTH_SECRET` and `MCP_MASTER_KEY` directly for this mode, using a separate
32-byte Base64 key for each. Export `DATABASE_URL` for the migration command.

```bash
npm install
npm run db:migrate       # apply pending migrations
npm run dev              # Next.js dev server on :3000
npm run typecheck        # strict TypeScript
npm run build            # production build
```

## Data model

The `users.clerk_user_id` column retains its original name for compatibility
with existing databases. New rows store the ZITADEL identity in that column.

```
users(id, clerk_user_id UNIQUE)
mail_accounts(id, user_id, label, email,
              imap_{host,port,secure,user,password_enc},
              smtp_{host,port,secure,user,password_enc},
              signature_html, writing_style, is_default)
calendar_accounts(id, user_id, label,
                  caldav_url, username, password_enc,
                  default_calendar_url, exposed_calendar_urls,
                  color, is_default)
oauth_clients(id, client_secret_hash, redirect_uris[], token_endpoint_auth_method)
oauth_auth_codes(code, client_id, user_id, redirect_uri,
                 code_challenge, code_challenge_method, expires_at, consumed_at)
oauth_tokens(id, access_token_hash UNIQUE, refresh_token_hash,
             client_id, user_id, access_expires_at, refresh_expires_at, revoked_at)
```

## Security notes

- Master key: AES-256-GCM, IV per ciphertext, authenticated. Ciphertext = `base64(iv(12) ‖ ct ‖ tag(16))`.
- Passwords are never returned from the REST API — only their encrypted blob is stored.
- Access tokens are **opaque** random strings; DB stores only their SHA-256.
- Refresh tokens rotate on every use (old one is revoked).
- Signatures pass through DOMPurify server-side before storage *and* before being injected into outgoing mail.
- Attachment download URLs are HMAC-SHA256-signed (separate key derived from `MCP_MASTER_KEY`) and expire in 15 minutes. They encode `{userId, accountId, folder, uid, index, exp}` — tampering is rejected in constant time, expired tokens are refused. Files are never written to disk on the MCP server; each request streams directly from IMAP and is garbage-collected after the response.
- The `/api/mcp` endpoint always returns `WWW-Authenticate: Bearer resource_metadata="…"` on 401, per RFC 9728.

## Out of scope (v1)

- XOAUTH2 for Gmail / Outlook IMAP (password/app-password only for now). Microsoft 365 often also needs administrator approval; see [Microsoft 365 accounts](docs/microsoft-365.md)
- **OAuth 2.0 for Google Calendar (CalDAV)** — Google deprecated basic auth; v1 only supports CalDAV providers that accept app passwords (iCloud, Fastmail, Nextcloud, OVH, Baïkal, …)
- Inline `VTIMEZONE` block generation — events are emitted with `TZID=<iana>` only; strict servers requiring `VTIMEZONE` are unsupported
- IMAP IDLE / push notifications
- Master-key rotation flow (schema supports it, tool not written yet)
- Per-user rate limiting on MCP tools

PRs welcome for any of the above.

## Contributing

Issues and PRs are welcome. Before opening a PR, please:

1. `npm run typecheck` must pass.
2. `npm run build` must pass.
3. Keep the monolith mindset: one Next.js app, one container, boring dependencies.

## License

[MIT](LICENSE) — do whatever you want, no warranty.
