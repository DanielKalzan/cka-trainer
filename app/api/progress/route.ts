import { NextResponse } from "next/server";
import { getProgressDb } from "@/lib/server/progressDb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = getProgressDb().getSnapshot();
    return NextResponse.json(snapshot);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Failed to read progress database" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const snapshot = getProgressDb().saveSnapshot({
      progress: body.progress as never,
      examAttempts: body.examAttempts as never,
    });
    return NextResponse.json(snapshot);
  } catch (err) {
    const message = (err as Error).message || "Failed to save progress";
    const status = message.startsWith("Invalid") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE() {
  try {
    const snapshot = getProgressDb().resetProgress();
    return NextResponse.json(snapshot);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Failed to reset progress" },
      { status: 500 },
    );
  }
}
