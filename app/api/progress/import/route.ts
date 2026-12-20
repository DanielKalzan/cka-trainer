import { NextResponse } from "next/server";
import { getProgressDb } from "@/lib/server/progressDb";

export const dynamic = "force-dynamic";

const SQLITE_HEADER = Buffer.from("SQLite format 3\0", "utf8");

function isSqliteBuffer(buffer: Buffer): boolean {
  return buffer.length >= SQLITE_HEADER.length && buffer.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER);
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const db = getProgressDb();

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Missing backup file" }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      if (isSqliteBuffer(buffer) || /\.(db|sqlite3?)$/i.test(file.name)) {
        if (!isSqliteBuffer(buffer)) {
          return NextResponse.json({ error: "File is not a valid SQLite database" }, { status: 400 });
        }
        const snapshot = db.importSqliteBuffer(buffer);
        return NextResponse.json({ ok: true, snapshot });
      }

      const parsed = JSON.parse(buffer.toString("utf8")) as Record<string, unknown>;
      if (!parsed || typeof parsed !== "object" || !parsed.progress) {
        return NextResponse.json({ error: "Invalid JSON backup file" }, { status: 400 });
      }
      const snapshot = db.saveSnapshot({
        progress: parsed.progress as never,
        examAttempts: (parsed.examAttempts ?? {}) as never,
      });
      return NextResponse.json({ ok: true, snapshot });
    }

    const body = (await request.json()) as Record<string, unknown>;
    if (!body || typeof body !== "object" || !body.progress) {
      return NextResponse.json({ error: "Invalid JSON backup payload" }, { status: 400 });
    }
    const snapshot = db.saveSnapshot({
      progress: body.progress as never,
      examAttempts: (body.examAttempts ?? {}) as never,
    });
    return NextResponse.json({ ok: true, snapshot });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Failed to import backup" },
      { status: 400 },
    );
  }
}
