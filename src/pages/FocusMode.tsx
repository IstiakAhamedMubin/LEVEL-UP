import { useFocusClock } from "@/hooks/useFocusClock";
import { useFocusTimer } from "@/stores/focusStore";
import * as React from "react";
import { Play, Pause, SkipForward, RefreshCw, Clock, CheckCircle, Coffee, Brain, Timer, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CircularProgress } from "@/components/ui/progress";
import { useAppStore } from "@/stores/appStore";
import { formatDuration, cn } from "@/lib/utils";

const PRESETS = [
  { label: "Focus", minutes: 25, icon: Brain, color: "text-primary" },
  { label: "Short break", minutes: 5, icon: Coffee, color: "text-success" },
  { label: "Long break", minutes: 15, icon: Timer, color: "text-warning" },
];


export const FocusMode: React.FC = () => {
  const {
    focusSessions,
    startFocusSession,
    endFocusSession,
    deleteFocusSession,
    tasks,
  } = useAppStore();
  const { state, sessionId, duration, startedAt, elapsedWhenPaused, linkedTaskId, remaining: displayRemaining } = useFocusClock();
  const set = useFocusTimer.setState;
  const setDuration = (duration: number) => set({ duration });
  const setLinkedTaskId = (linkedTaskId: string | null) => set({ linkedTaskId });

  const totalSeconds = duration * 60;
  const minutes = Math.floor(displayRemaining / 60);
  const secs = displayRemaining % 60;
  const progress = state === "idle" ? 0 : Math.min(100, ((totalSeconds - displayRemaining) / totalSeconds) * 100);

  const start = () => {
    if (state !== "idle") return;
    const id = startFocusSession(linkedTaskId || undefined, duration);
    set({ state: "running", sessionId: id, startedAt: Date.now(), elapsedWhenPaused: 0 });
  };

  const pause = () => {
    if (state !== "running") return;
    set({ state: "paused", elapsedWhenPaused: elapsedWhenPaused + (Date.now() - (startedAt ?? Date.now())) });
  };

  const resume = () => {
    if (state === "paused") set({ state: "running", startedAt: Date.now() });
  };

  const actualElapsedMinutes = () => {
    if (state === "running") {
      const elapsedMs = elapsedWhenPaused + (Date.now() - (startedAt ?? Date.now()));
      return Math.max(1, Math.min(duration, Math.round(elapsedMs / 60000)));
    }
    if (state === "paused") {
      return Math.max(1, Math.min(duration, Math.round(elapsedWhenPaused / 60000)));
    }
    return duration;
  };

  const finishAndReset = (completed: boolean) => {
    if (sessionId && !completed) {
      endFocusSession(sessionId, actualElapsedMinutes());
    }
    set({ state: "idle", sessionId: null, startedAt: null, elapsedWhenPaused: 0 });
  };

  const selectPreset = (mins: number) => {
    if (state !== "idle") return;
    setDuration(mins);
  };

  const completed = focusSessions.filter((s) => s.completed);
  const totalFocusTime = completed.reduce((sum, s) => sum + (s.completedMinutes || 0), 0);

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-3">
            <h1 className="page-heading">Focus Mode</h1>
            <Badge variant="secondary" className="rounded-full">Deep work</Badge>
          </div>
          <p className="text-muted-foreground mt-1">Deep work timer. Stay present, one session at a time.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-medium px-3 py-1.5">{completed.length} sessions completed</Badge>
          <Badge variant="outline" className="text-xs font-medium px-3 py-1.5">{formatDuration(totalFocusTime)} focused</Badge>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="lg:col-span-7"
        >
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="relative flex items-center justify-center min-h-[340px]">
                <div
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-0 transition-opacity duration-700",
                    state === "running" ? "opacity-100" : "opacity-0"
                  )}
                  style={{ background: "radial-gradient(circle at 50% 45%, hsl(var(--primary) / 0.16), transparent 60%)" }}
                />
                <CircularProgress
                  value={progress}
                  size={270}
                  thickness={14}
                  color={state === "completed" ? "hsl(var(--success))" : "hsl(var(--primary))"}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <div className="text-6xl font-mono font-bold tabular-nums tracking-tight">
                    {String(minutes).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                  </div>
                  <div
                    className={cn("mt-3 text-sm font-medium flex items-center gap-1.5", {
                      "text-primary": state === "running",
                      "text-success": state === "completed",
                      "text-muted-foreground": state === "idle" || state === "paused",
                    })}
                  >
                    <span
                      className={cn("h-1.5 w-1.5 rounded-full", {
                        "bg-primary animate-pulse": state === "running",
                        "bg-success": state === "completed",
                        "bg-muted-foreground/50": state === "idle" || state === "paused",
                      })}
                    />
                    {state === "running"
                      ? "Session in progress"
                      : state === "paused"
                        ? "Paused"
                        : state === "completed"
                          ? "Session complete"
                          : "Ready to start"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-6 pt-2">
                <Button
                  onClick={state === "paused" ? resume : start}
                  disabled={state === "running" || state === "completed"}
                  className="h-12 col-span-2 sm:col-span-1"
                >
                  <Play strokeWidth={2} className="w-4 h-4" />
                  {state === "paused" ? "Resume" : "Start"}
                </Button>
                <Button onClick={pause} disabled={state !== "running"} variant="outline" className="h-12">
                  <Pause strokeWidth={2} className="w-4 h-4" />
                  Pause
                </Button>
                <Button
                  onClick={() => finishAndReset(false)}
                  disabled={state === "idle"}
                  variant="outline"
                  className="h-12"
                >
                  <SkipForward strokeWidth={2} className="w-4 h-4" />
                  Skip
                </Button>
                <Button onClick={() => finishAndReset(state === "completed")} disabled={state === "idle"} variant="ghost" className="h-12">
                  <RefreshCw strokeWidth={2} className="w-4 h-4" />
                  Reset
                </Button>
              </div>

              <div className="p-6 pt-0 space-y-5 border-t border-border/50 mt-2">
                <div className="pt-5">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Session length</span>
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {PRESETS.map((p) => {
                      const Icon = p.icon;
                      const active = duration === p.minutes;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          disabled={state !== "idle"}
                          onClick={() => selectPreset(p.minutes)}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all disabled:opacity-50 disabled:pointer-events-none",
                            active
                              ? "border-primary/50 bg-primary/10 text-foreground shadow-sm shadow-primary/20"
                              : "border-border bg-background hover:bg-accent text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon strokeWidth={2} className={cn("w-4 h-4", active ? p.color : "")} />
                          {p.label}
                          <span className="text-xs opacity-60">{p.minutes}m</span>
                        </button>
                      );
                    })}
                    <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5">
                      <label htmlFor="custom-minutes" className="text-xs text-muted-foreground">
                        Custom
                      </label>
                      <input
                        id="custom-minutes"
                        type="number"
                        min={1}
                        max={180}
                        disabled={state !== "idle"}
                        value={duration}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          setDuration(Number.isFinite(v) ? Math.min(180, Math.max(1, v)) : 1);
                        }}
                        className="w-14 bg-transparent text-sm font-semibold focus:outline-none disabled:opacity-50"
                      />
                      <span className="text-xs text-muted-foreground">min</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="focus-task" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Link to task <span className="normal-case font-normal">(optional)</span>
                  </label>
                  <select
                    id="focus-task"
                    value={linkedTaskId || ""}
                    onChange={(e) => setLinkedTaskId(e.target.value || null)}
                    disabled={state !== "idle"}
                    className="mt-2 w-full h-11 bg-background border border-input rounded-xl px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                  >
                    <option value="">No linked task</option>
                    {tasks
                      .filter((t) => t.status !== "Completed")
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {state === "completed" && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mx-6 mb-6 p-4 rounded-xl border border-success/25 bg-success/5 flex items-center gap-3"
                >
                  <div className="h-9 w-9 rounded-lg bg-success/15 text-success flex items-center justify-center shrink-0">
                    <CheckCircle strokeWidth={2} className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-success">Session complete</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {duration} focused minutes logged. Take a breath, then go again.
                    </p>
                  </div>
                  <Button size="sm" onClick={() => finishAndReset(true)}>
                    Done
                  </Button>
                </motion.div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <Clock strokeWidth={2} className="w-3.5 h-3.5" /> Total focused
              </div>
              <div className="text-2xl font-bold mt-2 tabular-nums">{formatDuration(totalFocusTime)}</div>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <CheckCircle strokeWidth={2} className="w-3.5 h-3.5" /> Sessions
              </div>
              <div className="text-2xl font-bold mt-2 tabular-nums">{completed.length}</div>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock strokeWidth={2} className="w-4 h-4 text-primary" /> Recent sessions
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-border/50">
                {completed.slice(0, 8).map((s) => (
                  <div key={s.id} className="flex items-center gap-3 px-5 py-3.5 group">
                    <div className="h-8 w-8 rounded-lg bg-success/10 text-success flex items-center justify-center shrink-0">
                      <CheckCircle strokeWidth={2} className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {s.taskId ? tasks.find((t) => t.id === s.taskId)?.title || "Linked task" : "Focus session"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {s.completedMinutes} min • {new Date(s.startedAt).toLocaleDateString([], { month: "short", day: "numeric" })},{" "}
                        {new Date(s.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteFocusSession(s.id)}
                      aria-label="Delete focus session"
                      title="Delete session"
                      className="p-1.5 rounded-lg text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10 transition-all"
                    >
                      <Trash2 strokeWidth={2} className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {completed.length === 0 && (
                  <div className="px-5 py-10 text-center">
                    <div className="mx-auto h-10 w-10 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
                      <Clock strokeWidth={2} className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-medium mt-3">No sessions yet</p>
                    <p className="text-xs text-muted-foreground mt-1">Start your first focus block above.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};
