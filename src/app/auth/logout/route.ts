import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies } from "@/lib/oauth";

export async function POST() {
  await clearAuthCookies();
  return NextResponse.json({ success: true });
}

export async function GET(request: NextRequest) {
  await clearAuthCookies();
  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.searchParams.set("auth", "logged-out");
  return NextResponse.redirect(url);
}
