import { NextResponse } from "next/server";
import { getValidAccessToken } from "@/lib/oauth";

type BackendProxyConfig = {
  envKey: string;
  defaultBaseUrl: string;
};

function createBackendProxy({ envKey, defaultBaseUrl }: BackendProxyConfig) {
  const baseUrl = process.env[envKey] ?? defaultBaseUrl;

  function buildUrl(path = "") {
    if (!path) {
      return baseUrl;
    }
    if (path.startsWith("/")) {
      return `${baseUrl}${path}`;
    }
    return `${baseUrl}/${path}`;
  }

  async function proxyRequest(path: string, init?: RequestInit) {
    const headers = new Headers({ Accept: "application/json" });
    if (init?.headers) {
      const forwardedHeaders = new Headers(init.headers);
      forwardedHeaders.forEach((value, key) => headers.set(key, value));
    }

    const accessToken = await getValidAccessToken();
    if (!accessToken) {
      return new Response(JSON.stringify({ message: "Login required." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    headers.set("Authorization", `Bearer ${accessToken}`);

    const response = await fetch(buildUrl(path), {
      ...init,
      headers,
      cache: "no-store",
    });

    return response;
  }

  return { proxyRequest };
}

async function toNextResponse(response: Response) {
  if (response.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const contentType = response.headers.get("content-type") ?? "";
  const rawBody = await response.text();

  if (!rawBody) {
    return new NextResponse(null, { status: response.status });
  }

  if (contentType.includes("application/json")) {
    try {
      const json = JSON.parse(rawBody);
      return NextResponse.json(json, { status: response.status });
    } catch {
      // fall through to text handling
    }
  }

  return NextResponse.json({ message: rawBody }, { status: response.status });
}

export { createBackendProxy, toNextResponse };
