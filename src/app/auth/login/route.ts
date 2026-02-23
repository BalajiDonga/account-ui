import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import {
  buildAuthorizationUrl,
  persistCodeVerifier,
  persistState,
} from "@/lib/oauth";

function base64UrlEncode(buffer: Buffer) {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function generateCodeVerifier() {
  return base64UrlEncode(randomBytes(64));
}

function buildCodeChallenge(verifier: string) {
  return base64UrlEncode(createHash("sha256").update(verifier).digest());
}

export async function GET() {
  const state = randomBytes(24).toString("hex");
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = buildCodeChallenge(codeVerifier);
  await Promise.all([persistState(state), persistCodeVerifier(codeVerifier)]);
  const authorizationUrl = buildAuthorizationUrl(state, {
    codeChallenge,
    codeChallengeMethod: "S256",
  });
  return NextResponse.redirect(authorizationUrl);
}
