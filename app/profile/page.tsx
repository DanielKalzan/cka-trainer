"use client";

import { useRef, useState } from "react";
import { Award, Database, Download, Flame, RotateCcw, Upload, Zap } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { getDomain } from "@/lib/constants/domains";
import { BADGES } from "@/lib/gamification/badges";
import { currentStreak } from "@/lib/gamification/streak";
import { levelProgress } from "@/lib/gamification/xp";
import { getAllExercises } from "@/lib/content/registry";
import type { ProgressDbSnapshot } from "@/lib/server/progressDb";
import { useExamStore } from "@/store/useExamStore";
import { useProgressStore } from "@/store/useProgressStore";

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function parseDownloadFilename(header: string | null, fallback: string): string {
  const match = header?.match(/filename="([^"]+)"/);
  return match?.[1] ?? fallback;
}

export default function ProfilePage() {
  const progress = useProgressStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupNotice, setBackupNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  async function handleExport(format: "sqlite" | "json") {
    setBusy(true);
    setBackupNotice(null);
    try {
      const res = await fetch(`/api/progress/export?format=${format}`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Export failed (${res.status})`);
      }
      const fallback =
        format === "sqlite" ? "cka-trainer.db" : "cka-trainer-db.json";
      const filename = parseDownloadFilename(res.headers.get("content-disposition"), fallback);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setBackupNotice({ kind: "ok", text: `Saved ${filename}` });
    } catch (err) {
      setBackupNotice({ kind: "err", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleImport(file: File) {
    setBusy(true);
    setBackupNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/progress/import", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        snapshot?: ProgressDbSnapshot;
      };
      if (!res.ok || !data.snapshot) {
        throw new Error(data.error || `Import failed (${res.status})`);
      }
      useProgressStore.getState().hydrateFromServer(data.snapshot.progress);
      useExamStore.getState().hydrateFromServer(data.snapshot.examAttempts);
      setBackupNotice({ kind: "ok", text: `Restored from ${file.name}` });
    } catch (err) {
      setBackupNotice({ kind: "err", text: (err as Error).message });
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }
  const { level, intoLevel, levelSpan, ratio } = levelProgress(progress.xp);
  const streak = currentStreak(progress.activityDates);
  const exerciseTitles = new Map(getAllExercises().map((e) => [e.id, e.title]));

  const stats = [
    { label: "Level", value: String(level), icon: Zap },
    { label: "Total XP", value: String(progress.xp), icon: Zap },
    { label: "Streak", value: `${streak}d`, icon: Flame },
    { label: "Lessons", value: String(Object.keys(progress.lessonsCompleted).length) },
    { label: "Exercises", value: String(Object.keys(progress.exercisesPassed).length) },
    { label: "Active days", value: String(progress.activityDates.length) },
  ];

  const passedExercises = Object.entries(progress.exercisesPassed).sort((a, b) =>
    a[1].at < b[1].at ? 1 : -1,
  );
  const quizEntries = Object.entries(progress.quizBest).filter(([, q]) => q);

  return (
    <>
      <PageHeader title="Profile" subtitle="Stats, badges and training history." />

      <div className="space-y-6">
        {/* Stats + level bar */}
        <section className="rounded-xl border border-edge bg-surface p-6">
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {stats.map((s) => (
              <div key={s.label}>
                <div className="font-mono text-2xl font-bold">{s.value}</div>
                <div className="mt-0.5 text-xs text-muted">{s.label}</div>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <div className="flex justify-between font-mono text-xs text-muted">
              <span>level {level}</span>
              <span>
                {intoLevel} / {levelSpan} XP to level {level + 1}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-raised">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${Math.round(ratio * 100)}%` }}
              />
            </div>
          </div>
        </section>

        {/* Badges */}
        <section className="rounded-xl border border-edge bg-surface p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted">
            <Award className="h-4 w-4" />
            Badges · {Object.keys(progress.badges).length}/{BADGES.length}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BADGES.map((b) => {
              const earnedAt = progress.badges[b.id];
              const Icon = b.icon;
              return (
                <div
                  key={b.id}
                  className={`flex items-start gap-3 rounded-lg border p-4 ${
                    earnedAt
                      ? "border-warning/40 bg-warning/5"
                      : "border-edge bg-raised/30 opacity-60"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      earnedAt ? "bg-warning/15 text-warning" : "bg-raised text-faint"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{b.name}</div>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {b.description}
                    </p>
                    {earnedAt ? (
                      <p className="mt-1 font-mono text-[11px] text-warning">
                        earned {formatDate(earnedAt)}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* History */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-edge bg-surface p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">
              Exercises passed
            </h2>
            {passedExercises.length === 0 ? (
              <p className="text-sm text-faint">None yet — head to Practice.</p>
            ) : (
              <ul className="space-y-3">
                {passedExercises.map(([id, r]) => (
                  <li key={id} className="text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{exerciseTitles.get(id) ?? id}</span>
                      <span className="shrink-0 font-mono text-xs text-success">
                        +{r.xpAwarded} XP
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-muted">
                      {formatClock(r.timeSeconds)} / {formatClock(r.timeBudgetSeconds)} ·{" "}
                      {r.hintsUsed} hints · {formatDate(r.at)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-edge bg-surface p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">
              Quiz best scores
            </h2>
            {quizEntries.length === 0 ? (
              <p className="text-sm text-faint">No quiz runs yet.</p>
            ) : (
              <ul className="space-y-3">
                {quizEntries.map(([domainId, q]) => {
                  const domain = getDomain(domainId);
                  return (
                    <li key={domainId} className="text-sm">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-medium">{domain?.shortName ?? domainId}</span>
                        <span
                          className={`shrink-0 font-mono text-xs ${
                            q!.pct === 100 ? "text-success" : "text-muted"
                          }`}
                        >
                          {q!.pct}% ({q!.correct}/{q!.total})
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-muted">
                        {formatDate(q!.at)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Backup */}
        <section className="rounded-xl border border-edge bg-surface p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted">
            <Database className="h-4 w-4" />
            Database &amp; Backup
          </h2>
          <p className="mt-2 text-sm text-muted">
            Progress is persisted server-side in SQLite (mounted at{" "}
            <code className="font-mono text-xs text-ink">./data/cka-trainer.db</code>) with a
            localStorage cache. Export a backup copy or restore from a previous{" "}
            <code className="font-mono text-xs text-ink">.db</code> /{" "}
            <code className="font-mono text-xs text-ink">.json</code> file.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExport("sqlite")}
              className="flex items-center gap-2 rounded-lg border border-accent/50 bg-accent/10 px-4 py-2 text-sm font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export DB
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExport("json")}
              className="flex items-center gap-2 rounded-lg border border-edge px-4 py-2 text-sm text-muted transition-colors hover:border-faint hover:text-ink disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".db,.sqlite,.sqlite3,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImport(file);
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-lg border border-edge px-4 py-2 text-sm text-muted transition-colors hover:border-faint hover:text-ink disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              Import backup
            </button>
            {backupNotice ? (
              <span
                className={`font-mono text-xs ${
                  backupNotice.kind === "ok" ? "text-success" : "text-danger"
                }`}
              >
                {backupNotice.text}
              </span>
            ) : null}
          </div>
        </section>

        {/* Danger zone */}
        <section className="rounded-xl border border-danger/30 bg-surface p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-danger">
            Danger zone
          </h2>
          <p className="mt-2 text-sm text-muted">
            Wipes XP, badges, streak and all completion history. No undo.
          </p>
          <button
            onClick={() => {
              if (window.confirm("Reset ALL progress? This cannot be undone.")) {
                useProgressStore.getState().resetProgress();
              }
            }}
            className="mt-3 flex items-center gap-2 rounded-lg border border-danger/50 px-4 py-2 text-sm text-danger transition-colors hover:bg-danger/10"
          >
            <RotateCcw className="h-4 w-4" />
            Reset progress
          </button>
        </section>
      </div>
    </>
  );
}
