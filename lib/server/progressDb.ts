import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DOMAINS, type DomainId } from "@/lib/constants/domains";
import { pickProgressData } from "@/lib/gamification/exportDb";
import {
  EMPTY_PROGRESS,
  type ExerciseRecord,
  type ProgressData,
  type QuizRecord,
} from "@/lib/gamification/types";
import type { ExamAttempt, ExamTaskResult } from "@/store/useExamStore";

export interface ProgressDbSnapshot {
  progress: ProgressData;
  examAttempts: Record<string, ExamAttempt>;
}

const VALID_DOMAIN_IDS = new Set<string>(DOMAINS.map((d) => d.id));

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS user_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  xp INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lessons_completed (
  lesson_id TEXT PRIMARY KEY,
  completed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_best (
  domain_id TEXT PRIMARY KEY,
  correct INTEGER NOT NULL,
  total INTEGER NOT NULL,
  pct INTEGER NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exercises_passed (
  exercise_id TEXT PRIMARY KEY,
  domain_id TEXT NOT NULL,
  time_seconds INTEGER NOT NULL,
  time_budget_seconds INTEGER NOT NULL,
  hints_used INTEGER NOT NULL,
  xp_awarded INTEGER NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_dates (
  date_key TEXT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS badges (
  badge_id TEXT PRIMARY KEY,
  earned_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_attempts (
  attempt_id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  exam_title TEXT NOT NULL,
  at TEXT NOT NULL,
  time_used_seconds INTEGER NOT NULL,
  time_limit_seconds INTEGER NOT NULL,
  results_json TEXT NOT NULL,
  score_pct INTEGER NOT NULL,
  passed INTEGER NOT NULL
);
`;

export function resolveDbPath(): string {
  const configured = process.env.PROGRESS_DB_PATH?.trim();
  if (configured) return path.resolve(configured);
  return path.join(process.cwd(), "data", "cka-trainer.db");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asDomainId(value: unknown): DomainId | null {
  return typeof value === "string" && VALID_DOMAIN_IDS.has(value)
    ? (value as DomainId)
    : null;
}

/** Validate and normalize an untrusted ProgressData payload. */
export function normalizeProgressData(raw: unknown): ProgressData {
  if (!isRecord(raw)) {
    throw new Error("Invalid progress payload");
  }

  const xp =
    typeof raw.xp === "number" && Number.isFinite(raw.xp) && raw.xp >= 0
      ? Math.floor(raw.xp)
      : 0;

  const lessonsCompleted: Record<string, string> = {};
  if (isRecord(raw.lessonsCompleted)) {
    for (const [id, at] of Object.entries(raw.lessonsCompleted)) {
      if (typeof at === "string") lessonsCompleted[id] = at;
    }
  }

  const quizBest: Partial<Record<DomainId, QuizRecord>> = {};
  if (isRecord(raw.quizBest)) {
    for (const [key, val] of Object.entries(raw.quizBest)) {
      const domainId = asDomainId(key);
      if (!domainId || !isRecord(val)) continue;
      if (
        typeof val.correct === "number" &&
        typeof val.total === "number" &&
        typeof val.pct === "number" &&
        typeof val.at === "string"
      ) {
        quizBest[domainId] = {
          correct: val.correct,
          total: val.total,
          pct: val.pct,
          at: val.at,
        };
      }
    }
  }

  const exercisesPassed: Record<string, ExerciseRecord> = {};
  if (isRecord(raw.exercisesPassed)) {
    for (const [id, val] of Object.entries(raw.exercisesPassed)) {
      if (!isRecord(val)) continue;
      const domainId = asDomainId(val.domainId);
      if (!domainId) continue;
      if (
        typeof val.timeSeconds === "number" &&
        typeof val.timeBudgetSeconds === "number" &&
        typeof val.hintsUsed === "number" &&
        typeof val.xpAwarded === "number" &&
        typeof val.at === "string"
      ) {
        exercisesPassed[id] = {
          domainId,
          timeSeconds: val.timeSeconds,
          timeBudgetSeconds: val.timeBudgetSeconds,
          hintsUsed: val.hintsUsed,
          xpAwarded: val.xpAwarded,
          at: val.at,
        };
      }
    }
  }

  const activityDates = Array.isArray(raw.activityDates)
    ? Array.from(new Set(raw.activityDates.filter((d): d is string => typeof d === "string")))
    : [];

  const badges: Record<string, string> = {};
  if (isRecord(raw.badges)) {
    for (const [id, at] of Object.entries(raw.badges)) {
      if (typeof at === "string") badges[id] = at;
    }
  }

  return pickProgressData({
    xp,
    lessonsCompleted,
    quizBest,
    exercisesPassed,
    activityDates,
    badges,
  });
}

/** Validate and normalize an untrusted examAttempts map. */
export function normalizeExamAttempts(raw: unknown): Record<string, ExamAttempt> {
  if (!isRecord(raw)) {
    throw new Error("Invalid examAttempts payload");
  }
  const attempts: Record<string, ExamAttempt> = {};
  for (const [id, val] of Object.entries(raw)) {
    if (!isRecord(val)) continue;
    if (
      typeof val.id !== "string" ||
      typeof val.examId !== "string" ||
      typeof val.examTitle !== "string" ||
      typeof val.at !== "string" ||
      typeof val.timeUsedSeconds !== "number" ||
      typeof val.timeLimitSeconds !== "number" ||
      typeof val.scorePct !== "number" ||
      typeof val.passed !== "boolean" ||
      !Array.isArray(val.results)
    ) {
      continue;
    }
    const results: ExamTaskResult[] = val.results.filter(
      (r): r is ExamTaskResult =>
        isRecord(r) &&
        typeof r.exerciseId === "string" &&
        asDomainId(r.domainId) !== null &&
        typeof r.title === "string" &&
        typeof r.points === "number" &&
        typeof r.passed === "boolean" &&
        typeof r.feedback === "string",
    );
    attempts[id] = {
      id: val.id,
      examId: val.examId,
      examTitle: val.examTitle,
      at: val.at,
      timeUsedSeconds: val.timeUsedSeconds,
      timeLimitSeconds: val.timeLimitSeconds,
      results,
      scorePct: val.scorePct,
      passed: val.passed,
    };
  }
  return attempts;
}

function runInTransaction(db: DatabaseSync, fn: () => void): void {
  db.exec("BEGIN IMMEDIATE");
  try {
    fn();
    db.exec("COMMIT");
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback error if transaction already closed.
    }
    throw err;
  }
}

export class ProgressDatabase {
  private readonly db: DatabaseSync;

  constructor(private readonly dbPath: string = resolveDbPath()) {
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA busy_timeout = 3000;");
    this.db.exec(SCHEMA_SQL);
  }

  getPath(): string {
    return this.dbPath;
  }

  close(): void {
    this.db.close();
  }

  getSnapshot(): ProgressDbSnapshot {
    return readSnapshotFromDatabase(this.db);
  }

  saveProgress(progress: ProgressData): void {
    const clean = normalizeProgressData(progress);
    const now = new Date().toISOString();

    runInTransaction(this.db, () => {
      this.db
        .prepare(
          "INSERT INTO user_profile (id, xp, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET xp = excluded.xp, updated_at = excluded.updated_at",
        )
        .run(clean.xp, now);

      this.db.exec("DELETE FROM lessons_completed");
      const insertLesson = this.db.prepare(
        "INSERT INTO lessons_completed (lesson_id, completed_at) VALUES (?, ?)",
      );
      for (const [lessonId, completedAt] of Object.entries(clean.lessonsCompleted)) {
        insertLesson.run(lessonId, completedAt);
      }

      this.db.exec("DELETE FROM quiz_best");
      const insertQuiz = this.db.prepare(
        "INSERT INTO quiz_best (domain_id, correct, total, pct, at) VALUES (?, ?, ?, ?, ?)",
      );
      for (const [domainId, record] of Object.entries(clean.quizBest)) {
        if (!record) continue;
        insertQuiz.run(domainId, record.correct, record.total, record.pct, record.at);
      }

      this.db.exec("DELETE FROM exercises_passed");
      const insertExercise = this.db.prepare(
        "INSERT INTO exercises_passed (exercise_id, domain_id, time_seconds, time_budget_seconds, hints_used, xp_awarded, at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      );
      for (const [exerciseId, record] of Object.entries(clean.exercisesPassed)) {
        insertExercise.run(
          exerciseId,
          record.domainId,
          record.timeSeconds,
          record.timeBudgetSeconds,
          record.hintsUsed,
          record.xpAwarded,
          record.at,
        );
      }

      this.db.exec("DELETE FROM activity_dates");
      const insertActivity = this.db.prepare(
        "INSERT INTO activity_dates (date_key) VALUES (?)",
      );
      for (const dateKey of clean.activityDates) {
        insertActivity.run(dateKey);
      }

      this.db.exec("DELETE FROM badges");
      const insertBadge = this.db.prepare(
        "INSERT INTO badges (badge_id, earned_at) VALUES (?, ?)",
      );
      for (const [badgeId, earnedAt] of Object.entries(clean.badges)) {
        insertBadge.run(badgeId, earnedAt);
      }
    });
  }

  saveExamAttempts(examAttempts: Record<string, ExamAttempt>): void {
    const clean = normalizeExamAttempts(examAttempts);

    runInTransaction(this.db, () => {
      this.db.exec("DELETE FROM exam_attempts");
      const insertAttempt = this.db.prepare(
        "INSERT INTO exam_attempts (attempt_id, exam_id, exam_title, at, time_used_seconds, time_limit_seconds, results_json, score_pct, passed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      );
      for (const attempt of Object.values(clean)) {
        insertAttempt.run(
          attempt.id,
          attempt.examId,
          attempt.examTitle,
          attempt.at,
          attempt.timeUsedSeconds,
          attempt.timeLimitSeconds,
          JSON.stringify(attempt.results),
          attempt.scorePct,
          attempt.passed ? 1 : 0,
        );
      }
    });
  }

  saveSnapshot(snapshot: Partial<ProgressDbSnapshot>): ProgressDbSnapshot {
    if (snapshot.progress !== undefined) {
      this.saveProgress(snapshot.progress);
    }
    if (snapshot.examAttempts !== undefined) {
      this.saveExamAttempts(snapshot.examAttempts);
    }
    return this.getSnapshot();
  }

  resetProgress(): ProgressDbSnapshot {
    this.saveProgress(EMPTY_PROGRESS);
    return this.getSnapshot();
  }

  /** Create a consistent single-file SQLite backup via VACUUM INTO and return its bytes. */
  exportSqliteBuffer(): Buffer {
    const tmpFile = path.join(os.tmpdir(), `cka-trainer-export-${crypto.randomUUID()}.db`);
    try {
      this.db.prepare("VACUUM INTO ?").run(tmpFile);
      return fs.readFileSync(tmpFile);
    } finally {
      fs.rmSync(tmpFile, { force: true });
    }
  }

  /** Validate an uploaded SQLite database buffer and import its progress snapshot. */
  importSqliteBuffer(buffer: Buffer): ProgressDbSnapshot {
    const tmpFile = path.join(os.tmpdir(), `cka-trainer-import-${crypto.randomUUID()}.db`);
    let importedDb: DatabaseSync | null = null;
    try {
      fs.writeFileSync(tmpFile, buffer);
      importedDb = new DatabaseSync(tmpFile, { readOnly: true });
      const snapshot = readSnapshotFromDatabase(importedDb);
      importedDb.close();
      importedDb = null;
      return this.saveSnapshot(snapshot);
    } finally {
      if (importedDb) {
        try {
          importedDb.close();
        } catch {
          // Ignore close error on cleanup.
        }
      }
      fs.rmSync(tmpFile, { force: true });
    }
  }
}

function readSnapshotFromDatabase(db: DatabaseSync): ProgressDbSnapshot {
  const tableRows = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((r) => String(r.name));
  const tables = new Set(tableRows);

  const requiredTables = [
    "user_profile",
    "lessons_completed",
    "quiz_best",
    "exercises_passed",
    "activity_dates",
    "badges",
    "exam_attempts",
  ];
  for (const table of requiredTables) {
    if (!tables.has(table)) {
      throw new Error(`Invalid SQLite backup: missing table "${table}"`);
    }
  }

  const profileRow = db.prepare("SELECT xp FROM user_profile WHERE id = 1").get();
  const xp = typeof profileRow?.xp === "number" ? profileRow.xp : 0;

  const lessonsCompleted: Record<string, string> = {};
  for (const row of db.prepare("SELECT lesson_id, completed_at FROM lessons_completed").all()) {
    if (typeof row.lesson_id === "string" && typeof row.completed_at === "string") {
      lessonsCompleted[row.lesson_id] = row.completed_at;
    }
  }

  const quizBest: Partial<Record<DomainId, QuizRecord>> = {};
  for (const row of db.prepare("SELECT domain_id, correct, total, pct, at FROM quiz_best").all()) {
    const domainId = asDomainId(row.domain_id);
    if (
      domainId &&
      typeof row.correct === "number" &&
      typeof row.total === "number" &&
      typeof row.pct === "number" &&
      typeof row.at === "string"
    ) {
      quizBest[domainId] = {
        correct: row.correct,
        total: row.total,
        pct: row.pct,
        at: row.at,
      };
    }
  }

  const exercisesPassed: Record<string, ExerciseRecord> = {};
  for (const row of db
    .prepare(
      "SELECT exercise_id, domain_id, time_seconds, time_budget_seconds, hints_used, xp_awarded, at FROM exercises_passed",
    )
    .all()) {
    const domainId = asDomainId(row.domain_id);
    if (
      typeof row.exercise_id === "string" &&
      domainId &&
      typeof row.time_seconds === "number" &&
      typeof row.time_budget_seconds === "number" &&
      typeof row.hints_used === "number" &&
      typeof row.xp_awarded === "number" &&
      typeof row.at === "string"
    ) {
      exercisesPassed[row.exercise_id] = {
        domainId,
        timeSeconds: row.time_seconds,
        timeBudgetSeconds: row.time_budget_seconds,
        hintsUsed: row.hints_used,
        xpAwarded: row.xp_awarded,
        at: row.at,
      };
    }
  }

  const activityDates: string[] = [];
  for (const row of db.prepare("SELECT date_key FROM activity_dates ORDER BY date_key").all()) {
    if (typeof row.date_key === "string") {
      activityDates.push(row.date_key);
    }
  }

  const badges: Record<string, string> = {};
  for (const row of db.prepare("SELECT badge_id, earned_at FROM badges").all()) {
    if (typeof row.badge_id === "string" && typeof row.earned_at === "string") {
      badges[row.badge_id] = row.earned_at;
    }
  }

  const examAttempts: Record<string, ExamAttempt> = {};
  for (const row of db
    .prepare(
      "SELECT attempt_id, exam_id, exam_title, at, time_used_seconds, time_limit_seconds, results_json, score_pct, passed FROM exam_attempts",
    )
    .all()) {
    if (
      typeof row.attempt_id === "string" &&
      typeof row.exam_id === "string" &&
      typeof row.exam_title === "string" &&
      typeof row.at === "string" &&
      typeof row.time_used_seconds === "number" &&
      typeof row.time_limit_seconds === "number" &&
      typeof row.results_json === "string" &&
      typeof row.score_pct === "number"
    ) {
      let parsedResults: ExamTaskResult[] = [];
      try {
        const rawResults = JSON.parse(row.results_json);
        if (Array.isArray(rawResults)) {
          parsedResults = rawResults;
        }
      } catch {
        parsedResults = [];
      }
      examAttempts[row.attempt_id] = {
        id: row.attempt_id,
        examId: row.exam_id,
        examTitle: row.exam_title,
        at: row.at,
        timeUsedSeconds: row.time_used_seconds,
        timeLimitSeconds: row.time_limit_seconds,
        results: parsedResults,
        scorePct: row.score_pct,
        passed: Boolean(row.passed),
      };
    }
  }

  return {
    progress: {
      xp,
      lessonsCompleted,
      quizBest,
      exercisesPassed,
      activityDates,
      badges,
    },
    examAttempts,
  };
}

const globalForDb = globalThis as typeof globalThis & {
  __ckaProgressDb?: { path: string; instance: ProgressDatabase };
};

export function getProgressDb(): ProgressDatabase {
  const dbPath = resolveDbPath();
  if (!globalForDb.__ckaProgressDb || globalForDb.__ckaProgressDb.path !== dbPath) {
    if (globalForDb.__ckaProgressDb) {
      try {
        globalForDb.__ckaProgressDb.instance.close();
      } catch {
        // Ignore close error during path switch / hot reload.
      }
    }
    globalForDb.__ckaProgressDb = {
      path: dbPath,
      instance: new ProgressDatabase(dbPath),
    };
  }
  return globalForDb.__ckaProgressDb.instance;
}
