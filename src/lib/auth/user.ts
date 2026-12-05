import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { signInPath } from "./browser";

export async function requireBrowserSession(returnTo: string): Promise<void> {
  if (!(await auth())?.authIdentity) redirect(signInPath(returnTo));
}

export async function getCurrentUserRowId(): Promise<string | null> {
  const identity = (await auth())?.authIdentity;
  if (!identity) return null;

  const findUser = () => db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.authIdentity, identity))
    .limit(1);

  const [existing] = await findUser();
  if (existing) return existing.id;

  const [created] = await db
    .insert(users)
    .values({ authIdentity: identity })
    .onConflictDoNothing({ target: users.authIdentity })
    .returning({ id: users.id });

  // Another request may have created the user after our first lookup.
  const user = created ?? (await findUser())[0];
  return user.id;
}

export async function requireCurrentUserRowId(): Promise<string> {
  const userId = await getCurrentUserRowId();
  if (!userId) redirect(signInPath("/accounts"));
  return userId;
}
