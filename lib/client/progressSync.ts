"use client";

import { pickProgressData } from "@/lib/gamification/exportDb";
import type { ProgressData } from "@/lib/gamification/types";
import type { ExamAttempt } from "@/store/useExamStore";

export interface ServerProgressSnapshot {
  progress: ProgressData;
  examAttempts: Record<string, ExamAttempt>;
}

let syncChain: Promise<void> = Promise.resolve();

function enqueueSync(fn: () => Promise<void>): void {
  if (typeof window === "undefined") return;
  syncChain = syncChain.then(fn, fn).catch(() => {
    // Keep localStorage cache working if the backend is momentarily unreachable.
  });
}

export function hasProgressData(p: ProgressData): boolean {
  return (
    p.xp > 0 ||
    Object.keys(p.lessonsCompleted).length > 0 ||
    Object.keys(p.quizBest).length > 0 ||
    Object.keys(p.exercisesPassed).length > 0 ||
    p.activityDates.length > 0 ||
    Object.keys(p.badges).length > 0
  );
}

export function hasExamAttempts(attempts: Record<string, ExamAttempt>): boolean {
  return Object.keys(attempts).length > 0;
}

export async function fetchServerSnapshot(): Promise<ServerProgressSnapshot | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/progress", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as ServerProgressSnapshot;
  } catch {
    return null;
  }
}

export function syncSnapshotToServer(snapshot: Partial<ServerProgressSnapshot>): void {
  const body: Partial<ServerProgressSnapshot> = {};
  if (snapshot.progress) {
    body.progress = pickProgressData(snapshot.progress);
  }
  if (snapshot.examAttempts) {
    body.examAttempts = snapshot.examAttempts;
  }
  enqueueSync(async () => {
    await fetch("/api/progress", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    });
  });
}

export function resetProgressOnServer(): void {
  enqueueSync(async () => {
    await fetch("/api/progress", {
      method: "DELETE",
      keepalive: true,
    });
  });
}
