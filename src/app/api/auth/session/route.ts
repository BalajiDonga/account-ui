import { NextResponse } from "next/server";
import { getAuthStatus } from "@/lib/oauth";

export async function GET() {
  return NextResponse.json(await getAuthStatus());
}
