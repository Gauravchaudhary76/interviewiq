import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/ai/provider";

export async function GET() {
  try {
    const session = await getSessionUser();
    const status = await getIntegrationStatus(session?.userId);
    return NextResponse.json(status);
  } catch (err) {
    console.error("Config status error:", err);
    return NextResponse.json(
      { error: "Unable to read integration status." },
      { status: 500 }
    );
  }
}
