import { NextRequest, NextResponse } from "next/server";
import { proxyRequest, toNextResponse } from "./backend";

function handleError(error: unknown) {
  console.error("Payments proxy error", error);
  return NextResponse.json(
    { message: "Unable to reach the payment service." },
    { status: 502 }
  );
}

export async function GET() {
  try {
    const response = await proxyRequest("");
    return toNextResponse(response);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const response = await proxyRequest("", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return toNextResponse(response);
  } catch (error) {
    return handleError(error);
  }
}
