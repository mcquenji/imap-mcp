export const GMAIL_SERVERS = {
  imapHost: "imap.gmail.com",
  imapPort: 993,
  imapSecure: true,
  smtpHost: "smtp.gmail.com",
  smtpPort: 465,
  smtpSecure: true,
} as const;

export interface GmailCredentials {
  email: string;
  appPassword: string;
}

/** Google displays app passwords in groups of four; the spaces are not part of them. */
export function normalizeAppPassword(value: string): string {
  return value.replace(/\s+/g, "");
}

/**
 * Reads one "email, app password" pair per line, separated by whitespace, a
 * comma, a semicolon or a colon. Returns null unless every non-empty line is a
 * pair, so ordinary pastes are left alone.
 */
export function parseGmailCredentials(text: string): GmailCredentials[] | null {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const pairs: GmailCredentials[] = [];
  for (const line of lines) {
    const match = line.match(/^\s*([^\s,;:@]+@[^\s,;:@]+)[\s,;:]+(\S.*)$/);
    if (!match) return null;
    pairs.push({ email: match[1], appPassword: normalizeAppPassword(match[2]) });
  }
  return pairs.length > 0 ? pairs : null;
}
