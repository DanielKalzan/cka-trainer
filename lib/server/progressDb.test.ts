import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { EMPTY_PROGRESS, type ProgressData } from "@/lib/gamification/types";
import type { ExamAttempt } from "@/store/useExamStore";
import { ProgressDatabase } from "./progressDb";

const tempDirs: string[] = [];

function makeTempDbPath(name = "progress.db"): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cka-progress-db-test-"));
  tempDirs.push(dir);
  return path.join(dir, name);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("ProgressDatabase", () => {
  const sampleProgress: ProgressData = {
    xp: 320,
    lessonsCompleted: { "rbac-fast": "2026-12-14T10:00:00.000Z" },
    quizBest: {
      "cluster-architecture": {
        correct: 9,
        total: 10,
        pct: 90,
        at: "2026-12-14T11:00:00.000Z",
      },
    },
    exercisesPassed: {
      "ex-1": {
        domainId: "troubleshooting",
        timeSeconds: 120,
        timeBudgetSeconds: 300,
        hintsUsed: 1,
        xpAwarded: 85,
        at: "2026-12-14T12:00:00.000Z",
      },
    },
    activityDates: ["2026-12-13", "2026-12-14"],
    badges: { "first-lesson": "2026-12-14T10:00:00.000Z" },
  };

  const sampleAttempts: Record<string, ExamAttempt> = {
    "att-1": {
      id: "att-1",
      examId: "mock-1",
      examTitle: "CKA Mock Exam 1",
      at: "2026-12-14T13:00:00.000Z",
      timeUsedSeconds: 1800,
      timeLimitSeconds: 7200,
      results: [
        {
          exerciseId: "ex-1",
          domainId: "troubleshooting",
          title: "Fix broken pod",
          points: 10,
          passed: true,
          feedback: "Passed",
        },
      ],
      scorePct: 80,
      passed: true,
    },
  };

  it("initializes an empty snapshot and persists data across reopen", () => {
    const dbPath = makeTempDbPath();
    const db1 = new ProgressDatabase(dbPath);
    expect(db1.getSnapshot()).toEqual({
      progress: EMPTY_PROGRESS,
      examAttempts: {},
    });

    db1.saveSnapshot({ progress: sampleProgress, examAttempts: sampleAttempts });
    db1.close();

    const db2 = new ProgressDatabase(dbPath);
    expect(db2.getSnapshot()).toEqual({
      progress: sampleProgress,
      examAttempts: sampleAttempts,
    });
    db2.close();
  });

  it("resetProgress clears progress tables without wiping examAttempts", () => {
    const db = new ProgressDatabase(makeTempDbPath());
    db.saveSnapshot({ progress: sampleProgress, examAttempts: sampleAttempts });

    const afterReset = db.resetProgress();
    expect(afterReset).toEqual({
      progress: EMPTY_PROGRESS,
      examAttempts: sampleAttempts,
    });
    db.close();
  });

  it("exports a standalone SQLite backup and imports it into another database", () => {
    const src = new ProgressDatabase(makeTempDbPath("src.db"));
    src.saveSnapshot({ progress: sampleProgress, examAttempts: sampleAttempts });
    const exportedBytes = src.exportSqliteBuffer();
    src.close();

    expect(exportedBytes.subarray(0, 15).toString("utf8")).toBe("SQLite format 3");

    const dst = new ProgressDatabase(makeTempDbPath("dst.db"));
    const restored = dst.importSqliteBuffer(exportedBytes);
    expect(restored).toEqual({
      progress: sampleProgress,
      examAttempts: sampleAttempts,
    });
    dst.close();
  });

  it("rejects non-SQLite or invalid backup buffers without overwriting existing state", () => {
    const db = new ProgressDatabase(makeTempDbPath());
    db.saveSnapshot({ progress: sampleProgress, examAttempts: sampleAttempts });

    expect(() => db.importSqliteBuffer(Buffer.from("not a sqlite file"))).toThrow();
    expect(db.getSnapshot()).toEqual({
      progress: sampleProgress,
      examAttempts: sampleAttempts,
    });
    db.close();
  });
});
