import { NextRequest, NextResponse } from "next/server";
import { proxyRequest, toNextResponse } from "../../backend";

function handleError(error: unknown) {
  console.error("Payments proxy error", error);
  return NextResponse.json(
    { message: "Unable to reach the payment service." },
    { status: 502 }
  );
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const payload = await request.json();
    const params = await context.params;
    const response = await proxyRequest(`/${params.id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return toNextResponse(response);
  } catch (error) {
    return handleError(error);
  }
}
