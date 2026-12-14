import { describe, expect, it } from "vitest";
import {
  buildExportDbPayload,
  exportDbFilename,
  pickProgressData,
  serializeExportDb,
} from "./exportDb";
import { EMPTY_PROGRESS, type ProgressData } from "./types";
import type { ExamAttempt } from "@/store/useExamStore";

describe("exportDb", () => {
  const fixedDate = new Date("2026-12-14T20:00:00.000Z");

  it("pickProgressData strips extra store fields such as actions and transient events", () => {
    const storeLike = {
      ...EMPTY_PROGRESS,
      xp: 250,
      events: [{ id: 1, type: "xp", text: "+50 XP" }],
      completeLesson: () => {},
    } as unknown as ProgressData;

    const picked = pickProgressData(storeLike);
    expect(picked).toEqual({
      ...EMPTY_PROGRESS,
      xp: 250,
    });
    expect("events" in picked).toBe(false);
    expect("completeLesson" in picked).toBe(false);
  });

  it("buildExportDbPayload creates a versioned snapshot with progress and examAttempts", () => {
    const progress: ProgressData = {
      xp: 120,
      lessonsCompleted: { "rbac-fast": "2026-12-14T10:00:00.000Z" },
      quizBest: {
        "cluster-architecture": {
          correct: 8,
          total: 10,
          pct: 80,
          at: "2026-12-14T11:00:00.000Z",
        },
      },
      exercisesPassed: {},
      activityDates: ["2026-12-14"],
      badges: { "first-lesson": "2026-12-14T10:00:00.000Z" },
    };
    const examAttempts: Record<string, ExamAttempt> = {
      "att-1": {
        id: "att-1",
        examId: "mock-1",
        examTitle: "CKA Mock Exam 1",
        at: "2026-12-14T12:00:00.000Z",
        timeUsedSeconds: 1800,
        timeLimitSeconds: 7200,
        results: [],
        scorePct: 75,
        passed: true,
      },
    };

    const payload = buildExportDbPayload(progress, examAttempts, fixedDate);
    expect(payload).toEqual({
      version: 1,
      exportedAt: "2026-12-14T20:00:00.000Z",
      progress,
      examAttempts,
    });

    const parsed = JSON.parse(serializeExportDb(payload));
    expect(parsed).toEqual(payload);
  });

  it("exportDbFilename uses the ISO date prefix", () => {
    expect(exportDbFilename(fixedDate)).toBe("cka-trainer-db-2026-12-14.json");
  });
});
