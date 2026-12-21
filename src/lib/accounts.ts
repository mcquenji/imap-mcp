import { eq } from "drizzle-orm";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { mailAccounts } from "@/lib/db/schema";
import { sanitizeSignatureHtml } from "@/lib/smtp";
import type { AccountCreateInput } from "@/lib/validation/account";

/** Saves a mail account. A user's first account always becomes the default. */
export async function createMailAccount(
  userId: string,
  input: AccountCreateInput,
): Promise<string> {
  let isDefault = input.isDefault ?? false;

  if (isDefault) {
    await db
      .update(mailAccounts)
      .set({ isDefault: false })
      .where(eq(mailAccounts.userId, userId));
  } else {
    const existing = await db
      .select({ id: mailAccounts.id })
      .from(mailAccounts)
      .where(eq(mailAccounts.userId, userId))
      .limit(1);
    isDefault = existing.length === 0;
  }

  const [created] = await db
    .insert(mailAccounts)
    .values({
      userId,
      label: input.label,
      email: input.email,
      fromName: input.fromName?.trim() || null,
      imapHost: input.imapHost,
      imapPort: input.imapPort,
      imapSecure: input.imapSecure,
      imapUser: input.imapUser,
      imapPasswordEnc: encrypt(input.imapPassword),
      smtpHost: input.smtpHost,
      smtpPort: input.smtpPort,
      smtpSecure: input.smtpSecure,
      smtpUser: input.smtpUser,
      smtpPasswordEnc: encrypt(input.smtpPassword),
      signatureHtml: input.signatureHtml ? sanitizeSignatureHtml(input.signatureHtml) : null,
      writingStyle: input.writingStyle ?? null,
      isDefault,
    })
    .returning({ id: mailAccounts.id });

  return created.id;
}
