import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { calendarAccounts } from "@/lib/db/schema";
import { getCurrentUserRowId } from "@/lib/auth/user";
import { discoverCalendars } from "@/lib/caldav";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const userId = await getCurrentUserRowId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [acc] = await db
    .select()
    .from(calendarAccounts)
    .where(and(eq(calendarAccounts.id, id), eq(calendarAccounts.userId, userId)))
    .limit(1);
  if (!acc) return NextResponse.json({ error: "not found" }, { status: 404 });

  try {
    const calendars = await discoverCalendars(acc);
    return NextResponse.json({
      calendars: calendars.map(({ url, displayName, color, components }) => ({
        url,
        displayName,
        color,
        components,
      })),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
