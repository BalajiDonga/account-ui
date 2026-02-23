import { cookies } from "next/headers";

const ACCESS_TOKEN_COOKIE = "oauth_access_token";
const REFRESH_TOKEN_COOKIE = "oauth_refresh_token";
const EXPIRES_AT_COOKIE = "oauth_access_token_expires_at";
const STATE_COOKIE = "oauth_state";
const SCOPES_COOKIE = "oauth_scopes";
type CookieStore = Awaited<ReturnType<typeof cookies>>;

const isProduction = process.env.NODE_ENV === "production";
const secureCookie = isProduction;
const DEFAULT_REDIRECT_URI = "http://localhost:3000/login/oauth2/code/payments-client";

export type OAuthConfig = {
  authorizationUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string[];
};

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
};

function readEnv(name: string, fallback?: string) {
  const value = process.env[name];
  if (value) {
    return value;
  }
  return fallback;
}

export function getOAuthConfig(): OAuthConfig {
  const authorizationUrl = readEnv(
    "OAUTH_AUTHORIZATION_URL",
    "http://localhost:8082/oauth2/authorize"
  );
  const tokenUrl = readEnv("OAUTH_TOKEN_URL", "http://localhost:8082/oauth2/token");
  const clientId = readEnv("OAUTH_CLIENT_ID", "payments-client");
  const clientSecret = readEnv("OAUTH_CLIENT_SECRET", "payments-secret");
  const redirectUri = readEnv("OAUTH_REDIRECT_URI", DEFAULT_REDIRECT_URI);
  const scopes = readEnv(
    "OAUTH_SCOPES",
    "openid payments.read payments.write"
  )
    ?.split(/\s+/)
    .filter(Boolean);

  if (!authorizationUrl || !tokenUrl || !clientId || !clientSecret || !redirectUri) {
    throw new Error("Missing OAuth configuration. Check environment variables.");
  }

  if (!scopes || scopes.length === 0) {
    throw new Error("At least one OAuth scope must be configured.");
  }

  return {
    authorizationUrl,
    tokenUrl,
    clientId,
    clientSecret,
    redirectUri,
    scopes,
  };
}

function cookieOptions(maxAgeSeconds?: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: secureCookie,
    path: "/",
    ...(typeof maxAgeSeconds === "number" ? { maxAge: maxAgeSeconds } : {}),
  };
}

async function persistTokens(tokens: TokenResponse, config: OAuthConfig) {
  const store = await cookies();
  const expiresInSeconds = Math.max((tokens.expires_in ?? 0) - 30, 0);
  const expiresAt = Date.now() + expiresInSeconds * 1000;

  store.set(
    ACCESS_TOKEN_COOKIE,
    tokens.access_token,
    cookieOptions(tokens.expires_in ?? undefined)
  );
  store.set(EXPIRES_AT_COOKIE, expiresAt.toString(), cookieOptions(tokens.expires_in));

  if (tokens.refresh_token) {
    store.set(REFRESH_TOKEN_COOKIE, tokens.refresh_token, cookieOptions(60 * 60 * 24 * 30));
  }

  const existingScopes = store.get(SCOPES_COOKIE)?.value;
  const scopeValue =
    tokens.scope && tokens.scope.trim().length > 0
      ? tokens.scope
      : existingScopes ?? config.scopes.join(" ");
  store.set(SCOPES_COOKIE, scopeValue, cookieOptions(60 * 60 * 24 * 30));
}

function encodeBasicAuth(clientId: string, clientSecret: string) {
  const credentials = `${clientId}:${clientSecret}`;
  return Buffer.from(credentials).toString("base64");
}

async function requestToken(body: URLSearchParams) {
  const config = getOAuthConfig();
  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${encodeBasicAuth(config.clientId, config.clientSecret)}`,
    },
    body,
    cache: "no-store",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Token endpoint failed with status ${response.status}`);
  }

  const tokens = (await response.json()) as TokenResponse;
  await persistTokens(tokens, config);
  return tokens;
}

export function buildAuthorizationUrl(state: string) {
  const config = getOAuthConfig();
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: config.scopes.join(" "),
    state,
  });

  return `${config.authorizationUrl}?${params.toString()}`;
}

export async function exchangeAuthorizationCode(code: string) {
  const config = getOAuthConfig();
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: config.redirectUri,
  });

  await requestToken(params);
}

async function tryRefresh(refreshToken: string | undefined) {
  if (!refreshToken) {
    return null;
  }

  try {
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    const tokens = await requestToken(params);
    return tokens.access_token;
  } catch (error) {
    console.error("Unable to refresh OAuth token", error);
    await clearAuthCookies();
    return null;
  }
}

export async function getValidAccessToken(): Promise<string | null> {
  const store = await cookies();
  const accessToken = store.get(ACCESS_TOKEN_COOKIE)?.value;
  const expiresAtValue = store.get(EXPIRES_AT_COOKIE)?.value;
  const refreshToken = store.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!accessToken) {
    return tryRefresh(refreshToken);
  }

  if (!expiresAtValue) {
    return accessToken;
  }

  const expiresAt = Number(expiresAtValue);
  if (Number.isNaN(expiresAt) || expiresAt > Date.now()) {
    return accessToken;
  }

  return tryRefresh(refreshToken);
}

export async function clearAuthCookies() {
  const store = await cookies();
  store.delete(ACCESS_TOKEN_COOKIE);
  store.delete(REFRESH_TOKEN_COOKIE);
  store.delete(EXPIRES_AT_COOKIE);
  store.delete(SCOPES_COOKIE);
}

export async function persistState(state: string) {
  const store = await cookies();
  store.set(STATE_COOKIE, state, cookieOptions(5 * 60));
}

export async function consumeState(): Promise<string | undefined> {
  const store = await cookies();
  const state = store.get(STATE_COOKIE)?.value;
  if (state) {
    store.delete(STATE_COOKIE);
  }
  return state;
}

async function getStoredScopes(store?: CookieStore) {
  const cookieStore = store ?? (await cookies());
  const raw = cookieStore.get(SCOPES_COOKIE)?.value ?? "";
  return raw
    .split(" ")
    .map((scope) => scope.trim())
    .filter(Boolean);
}

export async function getAuthStatus(): Promise<{
  authenticated: boolean;
  expiresAt: number | null;
  scopes: string[];
}> {
  const store = await cookies();
  const accessToken = store.get(ACCESS_TOKEN_COOKIE)?.value;
  const expiresAt = store.get(EXPIRES_AT_COOKIE)?.value;
  return {
    authenticated: Boolean(accessToken),
    expiresAt: expiresAt ? Number(expiresAt) : null,
    scopes: await getStoredScopes(store),
  };
}
