import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { signInPath } from "@/lib/auth/browser";

export default auth((request) => {
  if (request.auth?.authIdentity) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(new URL(signInPath(pathname + search), request.url));
});

export const config = {
  runtime: "nodejs",
  matcher: ["/accounts/:path*", "/calendars/:path*", "/connect/:path*"],
};
