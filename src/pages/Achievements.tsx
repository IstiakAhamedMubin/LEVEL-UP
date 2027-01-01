import * as React from "react";
import { motion } from "framer-motion";
import {
  Trophy,
  CheckCircle,
  Flame,
  Sun,
  Moon,
  Zap,
  Activity,
  Award,
  Target,
  Clock,
  Star,
  Lock,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/stores/appStore";
import { toDateKey, formatDateKey, cn } from "@/lib/utils";

interface AchievementDef {
  key: string;
  title: string;
  description: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  /** Accent classes for the unlocked icon tile. */
  accent: string;
  /** Current value and goal for the progress bar. */
  progress: (ctx: AchievementContext) => { current: number; target: number };
}

interface AchievementContext {
  completedTasks: number;
  maxInOneDay: number;
  earlyBird: boolean;
  nightOwl: boolean;
  perfectDay: boolean;
  streak: number;
  longestStreak: number;
  completedGoals: number;
  completedFocus: number;
}

const DEFINITIONS: AchievementDef[] = [
  {
    key: "first_step",
    title: "First Step",
    description: "Complete your first task.",
    icon: CheckCircle,
    accent: "bg-primary/15 text-primary",
    progress: (c) => ({ current: Math.min(c.completedTasks, 1), target: 1 }),
  },
  {
    key: "getting_serious",
    title: "Getting Serious",
    description: "Complete 10 tasks.",
    icon: Target,
    accent: "bg-sky-500/15 text-sky-500",
    progress: (c) => ({ current: Math.min(c.completedTasks, 10), target: 10 }),
  },
  {
    key: "century_club",
    title: "Century Club",
    description: "Complete 100 tasks.",
    icon: Award,
    accent: "bg-amber-500/15 text-amber-500",
    progress: (c) => ({ current: Math.min(c.completedTasks, 100), target: 100 }),
  },
  {
    key: "productive_day",
    title: "Productive Day",
    description: "Complete 10 tasks in a single day.",
    icon: Flame,
    accent: "bg-orange-500/15 text-orange-500",
    progress: (c) => ({ current: Math.min(c.maxInOneDay, 10), target: 10 }),
  },
  {
    key: "early_bird",
    title: "Early Bird",
    description: "Complete a task before 8 AM.",
    icon: Sun,
    accent: "bg-yellow-500/15 text-yellow-500",
    progress: (c) => ({ current: c.earlyBird ? 1 : 0, target: 1 }),
  },
  {
    key: "night_owl",
    title: "Night Owl",
    description: "Complete a task after 10 PM.",
    icon: Moon,
    accent: "bg-indigo-500/15 text-indigo-400",
    progress: (c) => ({ current: c.nightOwl ? 1 : 0, target: 1 }),
  },
  {
    key: "consistency",
    title: "Consistency",
    description: "Maintain a 3-day streak.",
    icon: Zap,
    accent: "bg-primary/15 text-primary",
    progress: (c) => ({ current: Math.min(Math.max(c.streak, c.longestStreak), 3), target: 3 }),
  },
  {
    key: "one_week_strong",
    title: "One Week Strong",
    description: "Maintain a 7-day streak.",
    icon: Activity,
    accent: "bg-emerald-500/15 text-emerald-500",
    progress: (c) => ({ current: Math.min(Math.max(c.streak, c.longestStreak), 7), target: 7 }),
  },
  {
    key: "unstoppable",
    title: "Unstoppable",
    description: "Maintain a 30-day streak.",
    icon: Flame,
    accent: "bg-rose-500/15 text-rose-500",
    progress: (c) => ({ current: Math.min(Math.max(c.streak, c.longestStreak), 30), target: 30 }),
  },
  {
    key: "goal_crusher",
    title: "Goal Crusher",
    description: "Complete your first long-term goal.",
    icon: Trophy,
    accent: "bg-warning/15 text-warning",
    progress: (c) => ({ current: Math.min(c.completedGoals, 1), target: 1 }),
  },
  {
    key: "focus_master",
    title: "Focus Master",
    description: "Complete 10 focus sessions.",
    icon: Clock,
    accent: "bg-teal-500/15 text-teal-500",
    progress: (c) => ({ current: Math.min(c.completedFocus, 10), target: 10 }),
  },
  {
    key: "perfect_day",
    title: "Perfect Day",
    description: "Complete every task planned for a day.",
    icon: Star,
    accent: "bg-fuchsia-500/15 text-fuchsia-500",
    progress: (c) => ({ current: c.perfectDay ? 1 : 0, target: 1 }),
  },
];

const grid = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.04 } } };
const gridItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

export const AchievementsPage: React.FC = () => {
  const { achievements, tasks, goals, focusSessions, streak } = useAppStore();
  const navigate = useNavigate();

  const ctx: AchievementContext = React.useMemo(() => {
    const completed = tasks.filter((t) => t.status === "Completed");
    const perDay = new Map<string, number>();
    let earlyBird = false;
    let nightOwl = false;
    completed.forEach((t) => {
      if (!t.completedAt) return;
      const d = new Date(t.completedAt);
      if (isNaN(d.getTime())) return;
      const key = toDateKey(d);
      perDay.set(key, (perDay.get(key) ?? 0) + 1);
      const h = d.getHours();
      if (h < 8) earlyBird = true;
      if (h >= 22) nightOwl = true;
    });
    const maxInOneDay = Math.max(0, ...perDay.values());

    const byDate = new Map<string, typeof tasks>();
    tasks.forEach((t) => {
      const list = byDate.get(t.date) ?? [];
      list.push(t);
      byDate.set(t.date, list);
    });
    const todayKey = toDateKey(new Date());
    let perfectDay = false;
    byDate.forEach((list, dateKey) => {
      if (dateKey <= todayKey && list.length > 0 && list.every((t) => t.status === "Completed")) perfectDay = true;
    });

    return {
      completedTasks: completed.length,
      maxInOneDay,
      earlyBird,
      nightOwl,
      perfectDay,
      streak: streak.current,
      longestStreak: streak.longest,
      completedGoals: goals.filter((g) => g.status === "Completed").length,
      completedFocus: focusSessions.filter((s) => s.completed && (s.completedMinutes || 0) > 0).length,
    };
  }, [tasks, goals, focusSessions, streak]);

  const unlockedMap = React.useMemo(() => {
    const map = new Map<string, string>();
    achievements.forEach((a) => map.set(a.achievementId, a.unlockedAt));
    return map;
  }, [achievements]);

  const unlockedCount = DEFINITIONS.filter((d) => unlockedMap.has(d.key)).length;
  const total = DEFINITIONS.length;
  const pct = Math.round((unlockedCount / total) * 100);

  // The closest locked achievement to nudge the user toward.
  const nextUp = React.useMemo(() => {
    return DEFINITIONS.filter((d) => !unlockedMap.has(d.key))
      .map((d) => {
        const p = d.progress(ctx);
        return { def: d, ...p, ratio: p.target > 0 ? p.current / p.target : 0 };
      })
      .filter((x) => x.ratio > 0)
      .sort((a, b) => b.ratio - a.ratio)[0];
  }, [unlockedMap, ctx]);

  // Recently unlocked first in a small strip.
  const recent = React.useMemo(
    () =>
      DEFINITIONS.filter((d) => unlockedMap.has(d.key))
        .sort((a, b) => (unlockedMap.get(b.key) ?? "").localeCompare(unlockedMap.get(a.key) ?? ""))
        .slice(0, 4),
    [unlockedMap]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-heading">Achievements</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Unlock badges as you build consistency and momentum. Progress is tracked automatically.
          </p>
        </div>
        <Badge variant="outline" className="w-fit gap-1.5 border-warning/30 bg-warning/10 px-3 py-1.5 text-warning">
          <Trophy strokeWidth={2} className="h-3.5 w-3.5" />
          {unlockedCount} of {total} unlocked
        </Badge>
      </div>

      {/* Hero progress */}
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-warning/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <CardContent className="relative grid gap-6 p-6 lg:grid-cols-12 lg:items-center">
          <div className="flex items-center gap-5 lg:col-span-5">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-primary text-white shadow-lg shadow-primary/30">
              <Trophy strokeWidth={2} className="h-9 w-9" />
              <span className="absolute -bottom-2 -right-2 flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-card bg-warning px-1.5 text-xs font-bold text-warning-foreground shadow">
                {unlockedCount}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Collection progress</p>
              <p className="mt-1 text-3xl font-bold tabular-nums leading-none">
                {pct}<span className="text-lg font-semibold text-muted-foreground">%</span>
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {unlockedCount} unlocked · {total - unlockedCount} to go
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ProgressBar value={pct} />
            {nextUp ? (
              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border/70 bg-secondary/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", nextUp.def.accent)}>
                    <nextUp.def.icon strokeWidth={2} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Next up</p>
                    <p className="truncate text-sm font-semibold">{nextUp.def.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{nextUp.def.description}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                  <span className="text-xs font-semibold tabular-nums">
                    {nextUp.current} <span className="font-normal text-muted-foreground">/ {nextUp.target}</span>
                  </span>
                  <Button size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => navigate("/tasks")}>
                    Make progress <ArrowRight strokeWidth={2} className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ) : unlockedCount === total ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-success/25 bg-success/[0.07] px-3.5 py-3 text-sm text-success">
                <Sparkles strokeWidth={2} className="h-4 w-4" /> Every achievement unlocked — legendary consistency!
              </div>
            ) : (
              <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles strokeWidth={2} className="h-3.5 w-3.5 text-primary" />
                Complete tasks, check in on habits and finish focus sessions to unlock your first badge.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Recently unlocked strip */}
      {recent.length > 0 && (
        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recently unlocked</h2>
          <div className="flex flex-wrap gap-2">
            {recent.map((d) => {
              const Icon = d.icon;
              const date = unlockedMap.get(d.key);
              return (
                <div key={d.key} className="flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2">
                  <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", d.accent)}>
                    <Icon strokeWidth={2} className="h-3.5 w-3.5" />
                  </span>
                  <div className="leading-tight">
                    <span className="block text-xs font-semibold">{d.title}</span>
                    <span className="block text-[10px] text-muted-foreground">
                      {date ? formatDateKey(toDateKey(new Date(date)), "MMM d, yyyy") : "Unlocked"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* All achievements */}
      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          All achievements
        </h2>
        <motion.div variants={grid} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DEFINITIONS.map((d) => (
            <motion.div key={d.key} variants={gridItem}>
              <AchievementCard def={d} unlocked={unlockedMap.has(d.key)} unlockedAt={unlockedMap.get(d.key)} progress={d.progress(ctx)} />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  );
};

function AchievementCard({
  def,
  unlocked,
  unlockedAt,
  progress,
}: {
  def: AchievementDef;
  unlocked: boolean;
  unlockedAt?: string;
  progress: { current: number; target: number };
}) {
  const Icon = def.icon;
  const pct = progress.target > 0 ? Math.min(100, Math.round((progress.current / progress.target) * 100)) : 0;

  return (
    <Card
      className={cn(
        "relative flex h-full flex-col overflow-hidden p-5 transition-all duration-300",
        unlocked
          ? "border-warning/25 hover:-translate-y-0.5 hover:shadow-elegant-hover"
          : "bg-card/40 hover:border-border"
      )}
    >
      {unlocked && (
        <>
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-warning/10 blur-2xl" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-warning/60 to-transparent" />
        </>
      )}
      <div className="relative flex items-start justify-between gap-3">
        <span
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-2xl transition-all",
            unlocked ? cn(def.accent, "shadow-sm") : "bg-secondary text-muted-foreground/50"
          )}
        >
          <Icon strokeWidth={2} className="h-5.5 w-5.5" />
        </span>
        {unlocked ? (
          <Badge variant="outline" className="border-warning/30 bg-warning/10 text-[10px] text-warning">
            <Sparkles strokeWidth={2} className="mr-1 h-2.5 w-2.5" /> Unlocked
          </Badge>
        ) : (
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary/70 text-muted-foreground/60"
            title="Locked"
            aria-label="Locked"
          >
            <Lock strokeWidth={2} className="h-3.5 w-3.5" />
          </span>
        )}
      </div>

      <h3 className={cn("mt-3.5 text-[15px] font-semibold leading-tight", unlocked ? "text-foreground" : "text-foreground/70")}>
        {def.title}
      </h3>
      <p className={cn("mt-1 text-xs leading-relaxed", unlocked ? "text-muted-foreground" : "text-muted-foreground/70")}>
        {def.description}
      </p>

      <div className="mt-auto pt-4">
        {unlocked ? (
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-success">
            <CheckCircle strokeWidth={2.5} className="h-3.5 w-3.5" />
            Unlocked {unlockedAt ? formatDateKey(toDateKey(new Date(unlockedAt)), "MMM d, yyyy") : ""}
          </p>
        ) : (
          <>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-semibold tabular-nums text-foreground/80">
                {progress.current} <span className="font-normal text-muted-foreground">/ {progress.target}</span>
              </span>
            </div>
            <ProgressBar value={pct} />
          </>
        )}
      </div>
    </Card>
  );
}
