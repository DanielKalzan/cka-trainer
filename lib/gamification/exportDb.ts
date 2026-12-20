import type { ProgressData } from "@/lib/gamification/types";
import type { ExamAttempt } from "@/store/useExamStore";

export interface ExportedProgressDB {
  version: 1;
  exportedAt: string;
  progress: ProgressData;
  examAttempts: Record<string, ExamAttempt>;
}

/** Pick only persisted ProgressData fields (excluding store actions and transient UI events). */
export function pickProgressData(source: ProgressData): ProgressData {
  return {
    xp: source.xp,
    lessonsCompleted: source.lessonsCompleted,
    quizBest: source.quizBest,
    exercisesPassed: source.exercisesPassed,
    activityDates: source.activityDates,
    badges: source.badges,
  };
}

/** Build a versioned JSON-serializable snapshot of all persisted user progress. */
export function buildExportDbPayload(
  progress: ProgressData,
  examAttempts: Record<string, ExamAttempt>,
  now: Date = new Date(),
): ExportedProgressDB {
  return {
    version: 1,
    exportedAt: now.toISOString(),
    progress: pickProgressData(progress),
    examAttempts,
  };
}

/** Format the export payload as pretty-printed JSON. */
export function serializeExportDb(payload: ExportedProgressDB): string {
  return JSON.stringify(payload, null, 2);
}

/** Build a dated filename for the downloaded backup JSON. */
export function exportDbFilename(now: Date = new Date()): string {
  const date = now.toISOString().slice(0, 10);
  return `cka-trainer-db-${date}.json`;
}

/** Trigger a browser download of the user's persisted progress and mock exam attempts. */
export function downloadExportDb(
  progress: ProgressData,
  examAttempts: Record<string, ExamAttempt>,
  now: Date = new Date(),
): string {
  const filename = exportDbFilename(now);
  const payload = buildExportDbPayload(progress, examAttempts, now);
  const json = serializeExportDb(payload);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}
