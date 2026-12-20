import { NextResponse } from "next/server";
import {
  buildExportDbPayload,
  exportDbFilename,
  serializeExportDb,
} from "@/lib/gamification/exportDb";
import { getProgressDb } from "@/lib/server/progressDb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const format = url.searchParams.get("format") ?? "sqlite";
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const db = getProgressDb();

    if (format === "json") {
      const snapshot = db.getSnapshot();
      const json = serializeExportDb(
        buildExportDbPayload(snapshot.progress, snapshot.examAttempts, now),
      );
      return new NextResponse(json, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${exportDbFilename(now)}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const buffer = db.exportSqliteBuffer();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/x-sqlite3",
        "Content-Disposition": `attachment; filename="cka-trainer-${date}.db"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Failed to export database" },
      { status: 500 },
    );
  }
}
