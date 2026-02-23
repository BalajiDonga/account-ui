import { NextRequest, NextResponse } from "next/server";
import { proxyRequest, toNextResponse } from "../backend";

function handleError(error: unknown) {
  console.error("Payments proxy error", error);
  return NextResponse.json(
    { message: "Unable to reach the payment service." },
    { status: 502 }
  );
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    const response = await proxyRequest(`/${params.id}`);
    return toNextResponse(response);
  } catch (error) {
    return handleError(error);
  }
}
