import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { createMailAccount } from "@/lib/accounts";
import { getCurrentUserRowId } from "@/lib/auth/user";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { mailAccounts } from "@/lib/db/schema";
import { GMAIL_SERVERS } from "@/lib/gmail";
import { testImapConnection } from "@/lib/imap";
import { testSmtpConnection } from "@/lib/smtp";
import { gmailAccountSchema } from "@/lib/validation/account";

function connectionError(protocol: string, reason: unknown): string {
  const err = reason as { authenticationFailed?: boolean; code?: string; message?: string };
  if (err?.authenticationFailed || err?.code === "EAUTH") {
    return "Google rejected the sign-in. Check the email address and app password. For Workspace accounts, an administrator may have turned off IMAP or app passwords.";
  }
  return `Could not connect to Gmail over ${protocol}: ${err?.message ?? String(reason)}`;
}

/** Adds a Gmail account from an email address and app password, once both connections work. */
export async function POST(req: Request) {
  const userId = await getCurrentUserRowId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = gmailAccountSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const { email, appPassword } = parsed.data;

  const [existing] = await db
    .select({ id: mailAccounts.id })
    .from(mailAccounts)
    .where(
      and(
        eq(mailAccounts.userId, userId),
        eq(mailAccounts.imapHost, GMAIL_SERVERS.imapHost),
        eq(sql`lower(${mailAccounts.email})`, email.toLowerCase()),
      ),
    )
    .limit(1);
  if (existing) {
    return NextResponse.json({ error: "This account has already been added." }, { status: 409 });
  }

  const passwordEnc = encrypt(appPassword);
  const candidate = {
    ...GMAIL_SERVERS,
    email,
    fromName: null,
    signatureHtml: null,
    imapUser: email,
    imapPasswordEnc: passwordEnc,
    smtpUser: email,
    smtpPasswordEnc: passwordEnc,
  };
  const [imap, smtp] = await Promise.allSettled([
    testImapConnection(candidate),
    testSmtpConnection(candidate),
  ]);
  if (imap.status === "rejected") {
    return NextResponse.json({ error: connectionError("IMAP", imap.reason) }, { status: 422 });
  }
  if (smtp.status === "rejected") {
    return NextResponse.json({ error: connectionError("SMTP", smtp.reason) }, { status: 422 });
  }

  const id = await createMailAccount(userId, {
    ...GMAIL_SERVERS,
    label: email,
    email,
    imapUser: email,
    imapPassword: appPassword,
    smtpUser: email,
    smtpPassword: appPassword,
  });
  return NextResponse.json({ id }, { status: 201 });
}
