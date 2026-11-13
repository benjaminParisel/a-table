import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "./client";

export async function updateSession(request: NextRequest) {
  const isLoginPage = request.nextUrl.pathname === "/login";
  const isInvitePage = request.nextUrl.pathname.startsWith("/invite/");
  const isApiRoute = request.nextUrl.pathname.startsWith("/api");

  const sessionId = request.cookies.get("session")?.value;
  let authenticated = false;

  if (sessionId) {
    const result = await getDb().execute({
      sql: "SELECT 1 FROM sessions WHERE id = ? AND expires_at > datetime('now')",
      args: [sessionId],
    });
    authenticated = result.rows.length > 0;
  }

  // Les routes API gèrent leur propre auth (getUser()/isAdmin()).
  if (isApiRoute) {
    return NextResponse.next();
  }

  if (!authenticated && !isLoginPage && !isInvitePage) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (authenticated && isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/recipes";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}
