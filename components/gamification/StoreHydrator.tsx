"use client";

import { useEffect } from "react";
import {
  fetchServerSnapshot,
  hasExamAttempts,
  hasProgressData,
  syncSnapshotToServer,
} from "@/lib/client/progressSync";
import { pickProgressData } from "@/lib/gamification/exportDb";
import { useExamStore } from "@/store/useExamStore";
import { useProgressStore } from "@/store/useProgressStore";

/** Rehydrates local cache after mount, then syncs with the server-side SQLite database. */
export default function StoreHydrator() {
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      await Promise.all([
        useProgressStore.persist.rehydrate(),
        useExamStore.persist.rehydrate(),
      ]);
      if (cancelled) return;

      const server = await fetchServerSnapshot();
      if (cancelled || !server) return;

      const serverHasData =
        hasProgressData(server.progress) || hasExamAttempts(server.examAttempts);
      if (serverHasData) {
        useProgressStore.getState().hydrateFromServer(server.progress);
        useExamStore.getState().hydrateFromServer(server.examAttempts);
        return;
      }

      // One-time auto-migration if the user already has localStorage progress from before SQLite.
      const localProgress = pickProgressData(useProgressStore.getState());
      const localAttempts = useExamStore.getState().attempts;
      if (hasProgressData(localProgress) || hasExamAttempts(localAttempts)) {
        syncSnapshotToServer({
          progress: localProgress,
          examAttempts: localAttempts,
        });
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
