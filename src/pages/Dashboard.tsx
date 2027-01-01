import * as React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CheckCircle,
  Clock,
  Zap,
  Target,
  Play,
  ArrowRight,
  Flame,
  ListTodo,
  CalendarDays,
  Quote,
  TrendingUp,
  Circle,
  Pencil,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { useAppStore, taskOccursOn } from "@/stores/appStore";
import { QuestBoard } from "@/components/QuestBoard";
import { TodayPanel } from "@/components/TodayPanel";
import { MOTIVATIONAL_QUOTES } from "@/types";
import type { Task } from "@/types";
import {
  toDateKey,
  today,
  formatTime,
  formatDuration,
  formatDateKey,
  daysUntilKey,
  cn,
} from "@/lib/utils";

const PRIORITY_DOT: Record<Task["priority"], string> = {
  High: "bg-destructive",
  Medium: "bg-warning",
  Low: "bg-muted-foreground/50",
};

const PRIORITY_BADGE: Record<Task["priority"], string> = {
  High: "border-destructive/30 bg-destructive/10 text-destructive",
  Medium: "border-warning/30 bg-warning/10 text-warning",
  Low: "border-border bg-secondary text-muted-foreground",
};

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05, delayChildren: 0.02 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

function isTodayISO(iso?: string): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  return toDateKey(d) === toDateKey(today());
}

export const Dashboard: React.FC = () => {
  const {
    tasks,
    levelInfo,
    streak,
    totalXP,
    settings,
    focusSessions,
    goals,
    completeTask,
    undoCompleteTask,
  } = useAppStore();
  const navigate = useNavigate();

  const todayKey = toDateKey(today());

  const todayTasks = React.useMemo(
    () =>
      tasks
        .filter((t) => taskOccursOn(t, today()))
        .sort((a, b) => (a.startTime || "99:99").localeCompare(b.startTime || "99:99")),
    [tasks, todayKey]
  );

  const completedToday = todayTasks.filter((t) => t.status === "Completed").length;
  const pendingToday = todayTasks.filter((t) => t.status === "Pending" || t.status === "In Progress").length;
  const missedToday = todayTasks.filter((t) => t.status === "Missed").length;
  const totalToday = todayTasks.length;
  const completionPct = totalToday ? Math.round((completedToday / totalToday) * 100) : 0;

  // Real focus time logged today (completed sessions only).
  const focusMinutesToday = React.useMemo(
    () =>
      focusSessions
        .filter((s) => s.completed && isTodayISO(s.endedAt ?? s.startedAt))
        .reduce((sum, s) => sum + (s.completedMinutes || 0), 0),
    [focusSessions]
  );

  const dailyFocusTarget = Math.max(1, settings.dailyFocusTarget);
  const dailyTaskTarget = Math.max(1, settings.dailyTaskTarget);

  // Daily productivity score 0–100, capped by targets so it reflects real progress.
  const taskScore = Math.min(1, completedToday / dailyTaskTarget);
  const focusScore = Math.min(1, focusMinutesToday / dailyFocusTarget);
  const isPerfectDay = totalToday > 0 && completedToday === totalToday;
  const perfectDayBonus = isPerfectDay ? 15 : 0;
  const taskPoints = Math.round(taskScore * 60);
  const focusPoints = Math.round(focusScore * 25);
  const dailyScore = Math.min(100, taskPoints + focusPoints + perfectDayBonus);

  // Next actions: incomplete tasks scheduled for today (upcoming by start time first).
  const upcomingTasks = React.useMemo(
    () =>
      tasks
        .filter((t) => t.date > todayKey && t.status !== "Completed")
        .sort((a, b) => `${a.date}${a.startTime ?? ""}`.localeCompare(`${b.date}${b.startTime ?? ""}`))
        .slice(0, 4),
    [tasks, todayKey]
  );

  const activeGoals = goals.filter((g) => g.status === "Active").slice(0, 3);
  const nextGoal = activeGoals[0];

  const quote = React.useMemo(() => {
    const seed = Number(todayKey.replace(/-/g, ""));
    return MOTIVATIONAL_QUOTES[seed % MOTIVATIONAL_QUOTES.length];
  }, [todayKey]);

  const xpForNext = Math.max(0, levelInfo.xpForNext - levelInfo.xpForCurrent);
  const xpCurrent = Math.max(0, totalXP - levelInfo.xpForCurrent);
  const maxedLevel = levelInfo.level >= 10;

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={item}>
        <TodayPanel quote={quote} />
      </motion.div>

      <motion.div variants={item}>
        <QuestBoard />
      </motion.div>

      {/* Stat cards */}
      <motion.div variants={item} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Tasks completed"
          value={`${completedToday}/${totalToday || 0}`}
          subtitle={totalToday === 0 ? "Nothing scheduled today" : `${pendingToday} pending · ${missedToday} missed`}
          icon={ListTodo}
          iconClass="bg-primary/12 text-primary"
          progress={completionPct}
        />
        <StatCard
          label="Focus time today"
          value={formatDuration(focusMinutesToday)}
          subtitle={`Target ${formatDuration(dailyFocusTarget)}`}
          icon={Clock}
          iconClass="bg-success/12 text-success"
          progress={Math.min(100, Math.round((focusMinutesToday / dailyFocusTarget) * 100))}
        />
        <StatCard
          label="Current streak"
          value={`${streak.current} ${streak.current === 1 ? "day" : "days"}`}
          subtitle={`Longest streak: ${streak.longest} days`}
          icon={Flame}
          iconClass="bg-warning/12 text-warning"
        />
        <StatCard
          label="Total XP"
          value={totalXP.toLocaleString()}
          subtitle={`Level ${levelInfo.level} · ${levelInfo.title}`}
          icon={Zap}
          iconClass="bg-sky-500/12 text-sky-500"
        />
      </motion.div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Today's schedule */}
        <motion.div variants={item} className="xl:col-span-8">
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-4">
              <div>
                <CardTitle className="text-base">Today's schedule</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  {totalToday === 0 ? "Your day is clear." : `${completedToday} of ${totalToday} tasks completed`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="rounded-full font-medium">{completionPct}%</Badge>
                <Button variant="ghost" size="sm" onClick={() => navigate("/tasks")} className="gap-1 text-xs">
                  View all <ArrowRight strokeWidth={2} className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {todayTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 px-6 py-12 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Sparkles strokeWidth={2} className="h-6 w-6" />
                  </div>
                  <h3 className="text-sm font-semibold">Nothing scheduled for today</h3>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                    Add your first task and start building momentum.
                  </p>
                  <Button size="sm" className="mt-4 gap-1.5" onClick={() => navigate("/tasks?new=1")}>
                    <Play strokeWidth={2} className="h-3.5 w-3.5" /> Add a task
                  </Button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {todayTasks.map((t) => (
                    <TaskRow
                      key={t.id}
                      task={t}
                      onToggle={() => (t.status === "Completed" ? undoCompleteTask(t.id) : completeTask(t.id))}
                      onEdit={() => navigate(`/tasks?edit=${t.id}`)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Right column */}
        <div className="space-y-6 xl:col-span-4">
          {/* Level card */}
          <motion.div variants={item}>
            <Card className="relative overflow-hidden">
              <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/15 blur-3xl" />
              <CardContent className="relative p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-primary text-base font-bold text-white shadow-lg shadow-primary/30">
                    {levelInfo.level}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Current level</p>
                    <p className="truncate text-base font-semibold">{levelInfo.title}</p>
                  </div>
                  <TrendingUp strokeWidth={2} className="h-5 w-5 shrink-0 text-primary" />
                </div>
                <div className="mt-4">
                  <ProgressBar value={levelInfo.progress * 100} />
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {maxedLevel ? "Maximum level reached" : `${xpCurrent} / ${xpForNext} XP to next level`}
                    </span>
                    <span className="font-semibold text-foreground">{totalXP.toLocaleString()} XP</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Daily score */}
          <motion.div variants={item}>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-base">Daily score</CardTitle>
                <span className="text-2xl font-bold tabular-nums">{dailyScore}<span className="text-sm font-medium text-muted-foreground">/100</span></span>
              </CardHeader>
              <CardContent className="pt-0">
                <ProgressBar value={dailyScore} />
                <div className="mt-4 space-y-2.5 text-xs">
                  <ScoreRow label="Tasks vs. target" hint={`${Math.min(completedToday, dailyTaskTarget)}/${dailyTaskTarget}`} points={taskPoints} max={60} color="bg-primary" />
                  <ScoreRow label="Focus vs. target" hint={`${Math.min(focusMinutesToday, dailyFocusTarget)}/${dailyFocusTarget}m`} points={focusPoints} max={25} color="bg-success" />
                  <ScoreRow label="Perfect-day bonus" hint={isPerfectDay ? "All tasks done" : "Complete every task"} points={perfectDayBonus} max={15} color="bg-warning" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Active goal or upcoming */}
          <motion.div variants={item}>
            {nextGoal ? (
              <Card className="cursor-pointer transition-transform hover:-translate-y-0.5" onClick={() => navigate(`/goals?goal=${nextGoal.id}`)}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Target strokeWidth={2} className="h-3.5 w-3.5 text-primary" /> Active goal
                    </span>
                    <ArrowRight strokeWidth={2} className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-semibold">{nextGoal.title}</p>
                  <div className="mt-3 flex items-baseline justify-between text-xs text-muted-foreground">
                    <span>{nextGoal.currentProgress} / {nextGoal.targetValue}</span>
                    <span>{daysUntilKey(nextGoal.targetDate) >= 0 ? `${daysUntilKey(nextGoal.targetDate)} days left` : "Target date passed"}</span>
                  </div>
                  <ProgressBar
                    value={nextGoal.targetValue > 0 ? (nextGoal.currentProgress / nextGoal.targetValue) * 100 : 0}
                    className="mt-2"
                  />
                </CardContent>
              </Card>
            ) : null}
          </motion.div>
        </div>
      </div>

      {/* Quote + upcoming row */}
      <motion.div variants={item} className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base">Upcoming tasks</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate("/calendar")} className="gap-1 text-xs">
              Open calendar <ArrowRight strokeWidth={2} className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {upcomingTasks.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-border/80 px-4 py-6">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                  <CalendarDays strokeWidth={2} className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Your calendar is clear</p>
                  <p className="text-xs text-muted-foreground">Schedule something for the days ahead to stay ahead.</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => navigate("/tasks?new=1")}>Add task</Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {upcomingTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => navigate(`/tasks?edit=${t.id}`)}
                    className="flex items-start gap-3 rounded-xl border border-border/60 bg-secondary/30 p-3.5 text-left transition-all hover:border-primary/30 hover:bg-secondary/60"
                  >
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", PRIORITY_DOT[t.priority])} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{t.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {daysUntilKey(t.date) === 1 ? "Tomorrow" : formatDateKey(t.date, "EEE, MMM d")}
                        {t.startTime ? ` · ${formatTime(t.startTime)}` : ""} · {t.category}
                      </span>
                    </span>
                    <Badge variant="outline" className={cn("shrink-0 text-[10px]", PRIORITY_BADGE[t.priority])}>{t.priority}</Badge>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden lg:col-span-4">
          <div className="pointer-events-none absolute -bottom-12 -right-12 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
          <CardContent className="relative flex h-full flex-col justify-center p-6">
            <Quote strokeWidth={2} className="h-6 w-6 text-primary/70" />
            <p className="mt-3 text-base font-medium leading-relaxed text-foreground">“{quote}”</p>
            <p className="mt-3 text-xs text-muted-foreground">Daily motivation · {formatDateKey(todayKey, "MMM d")}</p>
          </CardContent>
        </Card>
      </motion.div>

      {/* Empty-account helper */}
      {tasks.length === 0 && goals.length === 0 && (
        <motion.div variants={item} className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-5 sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Circle strokeWidth={2} className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">New here? Try the guided setup</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Create a task, set a goal or build a habit. You can also load sample data from Settings to explore first.
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2 sm:mt-0 sm:shrink-0">
            <Button size="sm" variant="outline" onClick={() => navigate("/goals?new=1")}>New goal</Button>
            <Button size="sm" onClick={() => navigate("/tasks?new=1")}>New task</Button>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};

function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  iconClass,
  progress,
}: {
  label: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  iconClass: string;
  progress?: number;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight">{value}</p>
          <p className="mt-1 truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", iconClass)}>
          <Icon strokeWidth={2} className="h-5 w-5" />
        </div>
      </div>
      {typeof progress === "number" && (
        <ProgressBar value={progress} className="mt-4" />
      )}
    </Card>
  );
}

function ScoreRow({ label, hint, points, max, color }: { label: string; hint: string; points: number; max: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums text-foreground">{points}<span className="font-normal text-muted-foreground">/{max}</span></span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
          <div className={cn("h-full rounded-full transition-all duration-500", color)} style={{ width: `${max > 0 ? Math.min(100, (points / max) * 100) : 0}%` }} />
        </div>
        <span className="w-20 truncate text-right text-[10px] text-muted-foreground">{hint}</span>
      </div>
    </div>
  );
}

function TaskRow({ task, onToggle, onEdit }: { task: Task; onToggle: () => void; onEdit: () => void }) {
  const isDone = task.status === "Completed";
  return (
    <div
      className={cn(
        "group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all",
        isDone
          ? "border-success/20 bg-success/[0.06]"
          : "border-border/60 hover:border-primary/25 hover:bg-accent/50"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={isDone ? `Undo completion of ${task.title}` : `Mark ${task.title} complete`}
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all",
          isDone
            ? "border-success bg-success text-success-foreground"
            : "border-border text-transparent hover:border-primary hover:bg-primary/10 hover:text-primary"
        )}
      >
        {isDone ? <CheckCircle strokeWidth={2.5} className="h-4 w-4" /> : <Circle strokeWidth={2} className="h-4 w-4" />}
      </button>

      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <span className={cn("truncate text-sm font-medium", isDone ? "text-muted-foreground line-through" : "text-foreground")}>
            {task.title}
          </span>
          {task.priority !== "Low" && (
            <span className={cn("hidden shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium sm:inline", PRIORITY_BADGE[task.priority])}>
              {task.priority}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
          {task.startTime && <span>{formatTime(task.startTime)}{task.endTime ? ` – ${formatTime(task.endTime)}` : ""}</span>}
          {task.startTime && <span className="text-border">•</span>}
          <span className="truncate">{task.category}</span>
          {task.estimatedDuration && (
            <>
              <span className="text-border">•</span>
              <span className="shrink-0">{formatDuration(task.estimatedDuration)}</span>
            </>
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${task.title}`}
        title="Edit task"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-all hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
      >
        <Pencil strokeWidth={2} className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
