import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { createMailAccount } from "@/lib/accounts";
import { db } from "@/lib/db";
import { mailAccounts } from "@/lib/db/schema";
import { getCurrentUserRowId } from "@/lib/auth/user";
import { accountCreateSchema } from "@/lib/validation/account";

export async function GET() {
  const userId = await getCurrentUserRowId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db
    .select({
      id: mailAccounts.id,
      label: mailAccounts.label,
      email: mailAccounts.email,
      fromName: mailAccounts.fromName,
      imapHost: mailAccounts.imapHost,
      imapPort: mailAccounts.imapPort,
      imapSecure: mailAccounts.imapSecure,
      imapUser: mailAccounts.imapUser,
      smtpHost: mailAccounts.smtpHost,
      smtpPort: mailAccounts.smtpPort,
      smtpSecure: mailAccounts.smtpSecure,
      smtpUser: mailAccounts.smtpUser,
      signatureHtml: mailAccounts.signatureHtml,
      writingStyle: mailAccounts.writingStyle,
      isDefault: mailAccounts.isDefault,
      createdAt: mailAccounts.createdAt,
    })
    .from(mailAccounts)
    .where(eq(mailAccounts.userId, userId))
    .orderBy(mailAccounts.createdAt);
  return NextResponse.json({ accounts: rows });
}

export async function POST(req: Request) {
  const userId = await getCurrentUserRowId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = accountCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const id = await createMailAccount(userId, parsed.data);

  return NextResponse.json({ id }, { status: 201 });
}
