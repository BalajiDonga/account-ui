import { NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookies,
  consumeCodeVerifier,
  consumeState,
  exchangeAuthorizationCode,
} from "@/lib/oauth";

function buildRedirect(request: NextRequest, status: string, message?: string) {
  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.searchParams.set("auth", status);
  if (message) {
    url.searchParams.set("message", message);
  } else {
    url.searchParams.delete("message");
  }
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    await clearAuthCookies();
    return buildRedirect(request, "error", error);
  }

  if (!code) {
    return buildRedirect(request, "error", "Missing authorization code");
  }

  const expectedState = await consumeState();
  const codeVerifier = await consumeCodeVerifier();
  if (!state || !expectedState || state !== expectedState) {
    await clearAuthCookies();
    return buildRedirect(request, "error", "State mismatch. Please try again.");
  }

  if (!codeVerifier) {
    await clearAuthCookies();
    return buildRedirect(request, "error", "Missing code verifier. Please try again.");
  }

  try {
    await exchangeAuthorizationCode(code, codeVerifier);
    return buildRedirect(request, "success");
  } catch (err) {
    console.error("OAuth callback exchange error", err);
    await clearAuthCookies();
    return buildRedirect(
      request,
      "error",
      err instanceof Error ? err.message : "Unable to complete login."
    );
  }
}
