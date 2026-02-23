import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { buildAuthorizationUrl, persistState } from "@/lib/oauth";

export async function GET() {
  const state = randomBytes(24).toString("hex");
  await persistState(state);
  const authorizationUrl = buildAuthorizationUrl(state);
  return NextResponse.redirect(authorizationUrl);
}
