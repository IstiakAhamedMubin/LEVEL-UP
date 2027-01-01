import { create } from "zustand";
import { persist } from "zustand/middleware";

export type SessionState = "idle" | "running" | "paused" | "completed";

interface FocusTimer {
  state: SessionState;
  sessionId: string | null;
  duration: number;
  startedAt: number | null;
  elapsedWhenPaused: number;
  linkedTaskId: string | null;
}

/** Persisted so a running timer survives navigation and reloads. */
export const useFocusTimer = create<FocusTimer>()(
  persist(
    (): FocusTimer => ({ state: "idle", sessionId: null, duration: 25, startedAt: null, elapsedWhenPaused: 0, linkedTaskId: null }),
    { name: "levelup_focus_timer" }
  )
);

export const remainingSeconds = (t: FocusTimer, now = Date.now()) => {
  if (t.state === "completed") return 0;
  const ms = t.elapsedWhenPaused + (t.state === "running" ? now - (t.startedAt ?? now) : 0);
  return Math.max(0, t.duration * 60 - Math.floor(ms / 1000));
};
