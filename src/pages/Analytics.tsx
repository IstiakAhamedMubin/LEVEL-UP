import * as React from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { eachDayOfInterval, format } from "date-fns";
import {
  Activity,
  ListTodo,
  CheckCircle2,
  Clock,
  Flame,
  BarChart3,
  PieChart as PieIcon,
  TrendingUp,
  CalendarRange,
} from "lucide-react";
import { useAppStore, taskOccursOn } from "@/stores/appStore";
import { toDateKey, today, subDays, formatDuration, cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Heatmap } from "@/components/Heatmap";
import type { Priority } from "@/types";

type Range = "7d" | "30d" | "90d";
const DAYS: Record<Range, number> = { "7d": 7, "30d": 30, "90d": 90 };

const PIE_COLORS = [
  "hsl(var(--primary))",
  "hsl(217 91% 62%)",
  "hsl(152 69% 48%)",
  "hsl(38 92% 56%)",
  "hsl(340 80% 62%)",
  "hsl(190 85% 50%)",
  "hsl(265 60% 45%)",
  "hsl(0 80% 62%)",
];

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 12,
  fontSize: 12,
  color: "hsl(var(--foreground))",
  boxShadow: "0 12px 30px -12px rgba(0,0,0,0.45)",
};
const tooltipLabelStyle: React.CSSProperties = { color: "hsl(var(--foreground))", fontWeight: 600, marginBottom: 4 };
const tooltipItemStyle: React.CSSProperties = { color: "hsl(var(--muted-foreground))" };

export const AnalyticsPage: React.FC = () => {
  const { tasks, focusSessions, habitCompletions, goals, streak } = useAppStore();
  const [range, setRange] = React.useState<Range>("30d");

  const end = React.useMemo(() => today(), []);

  const daily = React.useMemo(() => {
    const start = subDays(end, DAYS[range] - 1);
    const interval = eachDayOfInterval({ start, end });
    return interval.map((d) => {
      const key = toDateKey(d);
      const scheduled = tasks.filter((t) => taskOccursOn(t, d)).length;
      const completed = tasks.filter((t) => {
        if (t.status !== "Completed") return false;
        if (t.completedAt) {
          const c = new Date(t.completedAt);
          if (!isNaN(c.getTime())) return toDateKey(c) === key;
        }
        return t.date === key;
      }).length;
      return {
        date: format(d, range === "7d" ? "EEE" : "MMM d"),
        fullDate: format(d, "EEE, MMM d"),
        completed,
        scheduled: Math.max(scheduled, completed),
      };
    });
  }, [tasks, range, end]);

  const focusDaily = React.useMemo(() => {
    const start = subDays(end, DAYS[range] - 1);
    const interval = eachDayOfInterval({ start, end });
    const map = new Map<string, number>();
    focusSessions.forEach((s) => {
      if (!s.completed || (s.completedMinutes || 0) <= 0) return;
      const d = new Date(s.endedAt ?? s.startedAt);
      if (isNaN(d.getTime())) return;
      const key = toDateKey(d);
      map.set(key, (map.get(key) ?? 0) + (s.completedMinutes || 0));
    });
    return interval.map((d) => ({
      date: format(d, range === "7d" ? "EEE" : "MMM d"),
      fullDate: format(d, "EEE, MMM d"),
      minutes: map.get(toDateKey(d)) ?? 0,
    }));
  }, [focusSessions, range, end]);

  const rangeStats = React.useMemo(() => {
    const totalScheduled = daily.reduce((s, d) => s + d.scheduled, 0);
    const totalCompleted = daily.reduce((s, d) => s + d.completed, 0);
    const focusMinutes = focusDaily.reduce((s, d) => s + d.minutes, 0);
    const avgCompletion = totalScheduled ? Math.round((totalCompleted / totalScheduled) * 100) : 0;
    const activeDays = daily.filter((d) => d.completed > 0).length;
    return { totalScheduled, totalCompleted, focusMinutes, avgCompletion, activeDays };
  }, [daily, focusDaily]);

  const categoryData = React.useMemo(() => {
    const map = new Map<string, { total: number; completed: number }>();
    tasks.forEach((t) => {
      const entry = map.get(t.category) ?? { total: 0, completed: 0 };
      entry.total++;
      if (t.status === "Completed") entry.completed++;
      map.set(t.category, entry);
    });
    return [...map.entries()]
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
  }, [tasks]);

  const priorityData = React.useMemo(() => {
    const base: Record<Priority, { completed: number; total: number }> = {
      High: { completed: 0, total: 0 },
      Medium: { completed: 0, total: 0 },
      Low: { completed: 0, total: 0 },
    };
    tasks.forEach((t) => {
      base[t.priority].total++;
      if (t.status === "Completed") base[t.priority].completed++;
    });
    return (["High", "Medium", "Low"] as Priority[]).map((p) => ({
      priority: p,
      completed: base[p].completed,
      remaining: base[p].total - base[p].completed,
      total: base[p].total,
    }));
  }, [tasks]);

  const completedGoals = goals.filter((g) => g.status === "Completed").length;
  const hasData = tasks.length > 0 || focusSessions.length > 0 || habitCompletions.length > 0 || goals.length > 0;

  if (!hasData) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-heading">Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your productivity, measured from real data.</p>
        </div>
        <Card className="flex flex-col items-center justify-center px-6 py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <Activity strokeWidth={1.75} className="h-7 w-7" />
          </div>
          <h3 className="text-base font-semibold">No data yet</h3>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            Complete tasks, check in on habits and finish focus sessions — your charts and activity map will appear here.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-heading">Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your productivity, measured from real data.</p>
        </div>
        <div className="flex items-center rounded-xl border border-border bg-card p-0.5" role="tablist" aria-label="Date range">
          {(Object.keys(DAYS) as Range[]).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              onClick={() => setRange(r)}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all",
                range === r ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r === "7d" ? "7 days" : r === "30d" ? "30 days" : "90 days"}
            </button>
          ))}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Completion rate" value={`${rangeStats.avgCompletion}%`} hint={`${rangeStats.totalCompleted} of ${rangeStats.totalScheduled} tasks`} icon={TrendingUp} iconClass="bg-primary/12 text-primary" />
        <StatCard label="Tasks completed" value={String(rangeStats.totalCompleted)} hint={`${rangeStats.activeDays} active ${rangeStats.activeDays === 1 ? "day" : "days"}`} icon={CheckCircle2} iconClass="bg-success/12 text-success" />
        <StatCard label="Focus time" value={formatDuration(rangeStats.focusMinutes)} hint={`in the last ${DAYS[range]} days`} icon={Clock} iconClass="bg-sky-500/12 text-sky-500" />
        <StatCard label="Current streak" value={`${streak.current} ${streak.current === 1 ? "day" : "days"}`} hint={`Longest: ${streak.longest} days`} icon={Flame} iconClass="bg-warning/12 text-warning" />
      </div>

      {/* Heatmap */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-4">
          <div>
            <CardTitle className="text-base">Activity map</CardTitle>
            <CardDescription className="mt-1">Completed tasks, habit check-ins and focus sessions per day.</CardDescription>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarRange strokeWidth={2} className="h-3.5 w-3.5" /> Last 26 weeks
          </span>
        </CardHeader>
        <CardContent className="pt-0">
          <Heatmap tasks={tasks} habitCompletions={habitCompletions} focusSessions={focusSessions} weeks={26} />
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Completion trend */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp strokeWidth={2} className="h-4 w-4 text-primary" /> Task completion
            </CardTitle>
            <CardDescription>Completed vs. scheduled tasks per day.</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={daily} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} labelFormatter={(_, p) => (p && p[0] ? (p[0].payload as { fullDate: string }).fullDate : "")} />
                  <Line type="monotone" dataKey="scheduled" stroke="hsl(var(--muted-foreground))" strokeWidth={2} strokeDasharray="4 4" dot={false} name="Scheduled" />
                  <Line type="monotone" dataKey="completed" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={range === "7d" ? { r: 3, fill: "hsl(var(--primary))", strokeWidth: 0 } : false} activeDot={{ r: 4 }} name="Completed" />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Completed</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-muted-foreground" /> Scheduled</span>
            </div>
          </CardContent>
        </Card>

        {/* Focus time */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock strokeWidth={2} className="h-4 w-4 text-success" /> Focus time
            </CardTitle>
            <CardDescription>Minutes of deep work per day.</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={focusDaily} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--accent))", opacity: 0.5 }}
                    contentStyle={tooltipStyle}
                    labelStyle={tooltipLabelStyle}
                    itemStyle={tooltipItemStyle}
                    labelFormatter={(_, p) => (p && p[0] ? (p[0].payload as { fullDate: string }).fullDate : "")}
                    formatter={(value) => [`${value} min`, "Focus"]}
                  />
                  <Bar dataKey="minutes" fill="hsl(var(--success))" radius={[5, 5, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {formatDuration(rangeStats.focusMinutes)} focused across {focusSessions.filter((s) => s.completed && (s.completedMinutes || 0) > 0).length} completed sessions in total.
            </p>
          </CardContent>
        </Card>

        {/* Category donut */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <PieIcon strokeWidth={2} className="h-4 w-4 text-primary" /> Tasks by category
            </CardTitle>
            <CardDescription>All-time distribution of your tasks.</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {categoryData.length === 0 ? (
              <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">No tasks yet.</p>
            ) : (
              <div className="grid items-center gap-4 sm:grid-cols-2">
                <div className="relative h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} />
                      <Pie
                        data={categoryData.slice(0, 8)}
                        dataKey="total"
                        nameKey="category"
                        innerRadius="62%"
                        outerRadius="92%"
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {categoryData.slice(0, 8).map((_, i) => (
                          <Cell key={`cell-${i}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold tabular-nums leading-none">{tasks.length}</span>
                    <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Tasks</span>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {categoryData.slice(0, 6).map((c, i) => (
                    <div key={c.category} className="text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                          <span className="truncate text-muted-foreground">{c.category}</span>
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">{c.completed}/{c.total}</span>
                      </div>
                    </div>
                  ))}
                  {categoryData.length > 6 && (
                    <p className="text-[11px] text-muted-foreground">+{categoryData.length - 6} more categories</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Priority */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 strokeWidth={2} className="h-4 w-4 text-warning" /> Tasks by priority
            </CardTitle>
            <CardDescription>Completed vs. remaining tasks for each priority level.</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {tasks.length === 0 ? (
              <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">No tasks yet.</p>
            ) : (
              <>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={priorityData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="priority" width={64} tick={{ fontSize: 12, fill: "hsl(var(--foreground))" }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "hsl(var(--accent))", opacity: 0.5 }} contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} />
                      <Bar dataKey="completed" stackId="a" fill="hsl(var(--primary))" radius={[0, 0, 0, 0]} barSize={22} name="Completed" />
                      <Bar dataKey="remaining" stackId="a" fill="hsl(var(--secondary))" radius={[0, 5, 5, 0]} barSize={22} name="Remaining" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Completed</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-secondary" /> Remaining</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Footer summary */}
      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MiniSummary icon={ListTodo} label="Goals completed" value={`${completedGoals} / ${goals.length}`} />
          <MiniSummary icon={Flame} label="Longest streak" value={`${streak.longest} days`} />
          <MiniSummary icon={Clock} label="Total focus logged" value={formatDuration(focusSessions.filter((s) => s.completed).reduce((sum, s) => sum + (s.completedMinutes || 0), 0))} />
          <MiniSummary icon={CheckCircle2} label="Tasks completed (all time)" value={String(tasks.filter((t) => t.status === "Completed").length)} />
        </div>
      </Card>
    </div>
  );
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  iconClass,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  iconClass: string;
}) {
  return (
    <Card className="flex items-start justify-between gap-3 p-5">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tabular-nums leading-tight">{value}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconClass)}>
        <Icon strokeWidth={2} className="h-5 w-5" />
      </div>
    </Card>
  );
}

function MiniSummary({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
        <Icon strokeWidth={2} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}
