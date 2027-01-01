import * as React from "react";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Clock, CheckCircle, Circle, ListTodo, Inbox } from "lucide-react";
import { addDays, format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAppStore, taskOccursOn } from "@/stores/appStore";
import { TaskFormDialog } from "@/components/TaskFormDialog";
import { toast } from "@/components/ui/toast";
import type { Priority, Task } from "@/types";
import { PRIORITY_CONFIG } from "@/types";
import {
  toDateKey,
  today,
  parseDateKey,
  formatTime,
  formatDuration,
  timeToMinutes,
  minutesToTime,
  cn,
} from "@/lib/utils";

const START_HOUR = 6;
const END_HOUR = 24;
const HOUR_HEIGHT = 64; // px per hour
const TIMELINE_HEIGHT = (END_HOUR - START_HOUR) * HOUR_HEIGHT;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

const BLOCK_STYLES: Record<Priority, string> = {
  High: "border-l-destructive bg-destructive/[0.09] hover:bg-destructive/[0.14]",
  Medium: "border-l-warning bg-warning/[0.10] hover:bg-warning/[0.16]",
  Low: "border-l-primary bg-primary/[0.08] hover:bg-primary/[0.13]",
};

interface PositionedTask {
  task: Task;
  startMin: number;
  endMin: number;
  col: number;
  cols: number;
}

/** Lay out scheduled tasks on the timeline and assign side-by-side columns for overlaps. */
function layoutTasks(tasks: Task[]): PositionedTask[] {
  const items = tasks
    .filter((t) => !!t.startTime)
    .map((t) => {
      const startMin = timeToMinutes(t.startTime!);
      const rawEnd = t.endTime ? timeToMinutes(t.endTime) : startMin + (t.estimatedDuration || 60);
      const endMin = rawEnd > startMin ? rawEnd : startMin + 30;
      return { task: t, startMin: Math.max(startMin, START_HOUR * 60), endMin: Math.min(endMin, END_HOUR * 60) };
    })
    .filter((i) => i.endMin > i.startMin)
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  // Split into clusters of transitively-overlapping items.
  const clusters: Array<typeof items> = [];
  let current: typeof items = [];
  let clusterEnd = -1;
  for (const item of items) {
    if (current.length > 0 && item.startMin >= clusterEnd) {
      clusters.push(current);
      current = [];
      clusterEnd = -1;
    }
    current.push(item);
    clusterEnd = Math.max(clusterEnd, item.endMin);
  }
  if (current.length > 0) clusters.push(current);

  const out: PositionedTask[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: Array<{ item: (typeof items)[number]; col: number }> = [];
    for (const item of cluster) {
      let col = colEnds.findIndex((end) => end <= item.startMin);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(item.endMin);
      } else {
        colEnds[col] = item.endMin;
      }
      assigned.push({ item, col });
    }
    const cols = Math.max(1, colEnds.length);
    for (const a of assigned) out.push({ ...a.item, col: a.col, cols });
  }
  return out;
}

export const DailyPlanner: React.FC = () => {
  const { tasks, completeTask, undoCompleteTask } = useAppStore();

  const [selectedDate, setSelectedDate] = React.useState<string>(() => toDateKey(today()));
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editTaskId, setEditTaskId] = React.useState<string | null>(null);
  const [newDefaults, setNewDefaults] = React.useState<{ startTime: string; endTime: string }>({ startTime: "09:00", endTime: "10:00" });
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const dateObj = React.useMemo(() => parseDateKey(selectedDate) ?? today(), [selectedDate]);
  const todayKey = toDateKey(today());
  const isToday = selectedDate === todayKey;

  const dayTasks = React.useMemo(() => {
    return tasks
      .filter((t) => taskOccursOn(t, dateObj))
      .sort((a, b) => (a.startTime || "99:99").localeCompare(b.startTime || "99:99"));
  }, [tasks, dateObj]);

  const scheduled = React.useMemo(() => dayTasks.filter((t) => !!t.startTime), [dayTasks]);
  const unscheduled = React.useMemo(() => dayTasks.filter((t) => !t.startTime), [dayTasks]);
  const positioned = React.useMemo(() => layoutTasks(scheduled), [scheduled]);

  const plannedMinutes = React.useMemo(
    () =>
      scheduled.reduce((sum, t) => {
        const s = timeToMinutes(t.startTime!);
        const e = t.endTime ? timeToMinutes(t.endTime) : s + (t.estimatedDuration || 60);
        return sum + Math.max(0, e - s);
      }, 0),
    [scheduled]
  );
  const completedCount = dayTasks.filter((t) => t.status === "Completed").length;

  const goToDate = (d: Date) => setSelectedDate(toDateKey(d));
  const prevDay = () => goToDate(addDays(dateObj, -1));
  const nextDay = () => goToDate(addDays(dateObj, 1));
  const goToday = () => setSelectedDate(todayKey);

  const openCreate = (startTime = "09:00", endTime = "10:00") => {
    setNewDefaults({ startTime, endTime });
    setEditTaskId(null);
    setDialogOpen(true);
  };

  const openEdit = (taskId: string) => {
    setEditTaskId(taskId);
    setDialogOpen(true);
  };

  const handleSlotClick = (hour: number) => {
    const start = Math.min(hour, END_HOUR - 1);
    openCreate(minutesToTime(start * 60), minutesToTime((start + 1) * 60));
  };

  const toggleTask = (t: Task) => {
    if (t.status === "Completed") {
      undoCompleteTask(t.id);
    } else {
      completeTask(t.id);
      toast({ title: `+${PRIORITY_CONFIG[t.priority].xp} XP`, description: `"${t.title}" completed.`, type: "success" });
    }
  };

  // Current time indicator (only when viewing today).
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = isToday && nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60;
  const nowTop = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT;

  // Find the next free hour for the header "Schedule task" button.
  const firstFreeHour = React.useMemo(() => {
    const nowHour = isToday ? Math.max(START_HOUR, Math.min(END_HOUR - 1, now.getHours())) : 9;
    for (let h = nowHour; h < END_HOUR; h++) {
      const conflict = scheduled.some((t) => {
        const s = timeToMinutes(t.startTime!);
        const e = t.endTime ? timeToMinutes(t.endTime) : s + 60;
        return s < (h + 1) * 60 && e > h * 60;
      });
      if (!conflict) return h;
    }
    return 9;
  }, [scheduled, isToday, now]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="page-heading">Daily Planner</h1>
          <p className="mt-1 text-sm text-muted-foreground">Time-block your day, hour by hour. Click any slot to schedule a task.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            <Button variant="ghost" size="sm" onClick={prevDay} aria-label="Previous day" className="h-8 w-8 p-0">
              <ChevronLeft strokeWidth={2} className="h-4 w-4" />
            </Button>
            <button
              type="button"
              onClick={goToday}
              className="px-3 py-1.5 text-sm font-medium rounded-lg hover:bg-accent transition-colors text-center"
              title="Jump to today"
            >
              <span className="block text-sm font-semibold leading-tight">
                {isToday ? "Today" : format(dateObj, "EEE, MMM d")}
              </span>
              {!isToday && <span className="block text-[10px] text-muted-foreground leading-tight">{format(dateObj, "yyyy")}</span>}
            </button>
            <Button variant="ghost" size="sm" onClick={nextDay} aria-label="Next day" className="h-8 w-8 p-0">
              <ChevronRight strokeWidth={2} className="h-4 w-4" />
            </Button>
          </div>
          <Button onClick={() => openCreate(minutesToTime(firstFreeHour * 60), minutesToTime((firstFreeHour + 1) * 60))} className="gap-2">
            <Plus strokeWidth={2} className="h-4 w-4" /> Schedule task
          </Button>
        </div>
      </div>

      {/* Day summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard icon={ListTodo} label="Tasks scheduled" value={`${dayTasks.length}`} hint={`${completedCount} completed`} />
        <SummaryCard icon={Clock} label="Planned time" value={formatDuration(plannedMinutes)} hint={`${scheduled.length} time-blocked`} />
        <SummaryCard icon={CalendarDays} label="Unscheduled" value={`${unscheduled.length}`} hint={unscheduled.length ? "Drop them into a slot" : "Everything is time-blocked"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Timeline */}
        <Card className="overflow-hidden xl:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/60 py-4">
            <CardTitle className="text-base">{isToday ? "Today" : format(dateObj, "EEEE")} · {format(dateObj, "MMMM d")}</CardTitle>
            <span className="text-xs text-muted-foreground">{format(dateObj, "yyyy")}</span>
          </CardHeader>
          <CardContent className="p-0">
            <div className="relative flex">
              {/* Hour labels */}
              <div className="w-16 shrink-0 border-r border-border/50 bg-secondary/20 select-none" style={{ height: TIMELINE_HEIGHT }}>
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="relative text-right"
                    style={{ height: HOUR_HEIGHT }}
                  >
                    <span className="absolute right-2.5 -top-2 text-[10px] font-medium tabular-nums text-muted-foreground">
                      {minutesToTime(h * 60)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Grid + slots + blocks */}
              <div className="relative flex-1" style={{ height: TIMELINE_HEIGHT }}>
                {/* Slot layer (below blocks) */}
                <div className="absolute inset-0 z-0">
                  {HOURS.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleSlotClick(h)}
                      className="group block h-full w-full border-b border-border/40 text-left transition-colors hover:bg-primary/[0.04]"
                      style={{ height: HOUR_HEIGHT }}
                      aria-label={`Schedule a task at ${minutesToTime(h * 60)}`}
                    >
                      <span className="ml-2 mt-1 inline-flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                        <Plus strokeWidth={2.5} className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  ))}
                </div>

                {/* Current time line */}
                {showNowLine && (
                  <div className="pointer-events-none absolute left-0 right-0 z-20" style={{ top: nowTop }}>
                    <div className="relative h-px bg-destructive">
                      <span className="absolute -left-1 -top-[3px] h-[7px] w-[7px] rounded-full bg-destructive" />
                      <span className="absolute right-1 -top-2.5 rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold text-white">
                        {format(now, "HH:mm")}
                      </span>
                    </div>
                  </div>
                )}

                {/* Task blocks */}
                <div className="absolute inset-0 z-10">
                  {positioned.length === 0 && (
                    <div className="pointer-events-none absolute inset-x-4 top-10 flex flex-col items-center rounded-xl border border-dashed border-border/70 bg-background/60 px-4 py-6 text-center backdrop-blur-sm">
                      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                        <Clock strokeWidth={1.75} className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-medium">Nothing scheduled yet</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">Click an hour slot to time-block your first task.</p>
                    </div>
                  )}
                  {positioned.map(({ task: t, startMin, endMin, col, cols }) => {
                    const top = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                    const height = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT, 26);
                    const done = t.status === "Completed";
                    const compact = height < 44;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openEdit(t.id)}
                        className={cn(
                          "absolute z-10 overflow-hidden rounded-lg border border-border/50 border-l-[3px] px-2 py-1 text-left shadow-sm backdrop-blur-[2px] transition-all hover:z-30 hover:shadow-md focus-visible:z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          done ? "border-l-success bg-success/[0.09] hover:bg-success/[0.14]" : BLOCK_STYLES[t.priority]
                        )}
                        style={{
                          top: `${top}px`,
                          height: `${height}px`,
                          left: `calc(${(col / cols) * 100}% + 2px)`,
                          width: `calc(${100 / cols}% - 4px)`,
                        }}
                        title={`${t.title} · ${formatTime(t.startTime!)}${t.endTime ? ` – ${formatTime(t.endTime)}` : ""}`}
                      >
                        <div className="flex items-center gap-1.5">
                          {done && <CheckCircle strokeWidth={2.5} className="h-3 w-3 shrink-0 text-success" />}
                          <span className={cn("truncate text-xs font-semibold", done ? "text-muted-foreground line-through" : "text-foreground")}>
                            {t.title}
                          </span>
                        </div>
                        {!compact && (
                          <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
                            {formatTime(t.startTime!)}{t.endTime ? ` – ${formatTime(t.endTime)}` : ""} · {t.category}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Task lists */}
        <div className="space-y-6 xl:col-span-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">Scheduled</CardTitle>
              <Badge variant="secondary" className="rounded-full">{scheduled.length}</Badge>
            </CardHeader>
            <CardContent className="p-0">
              {scheduled.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-muted-foreground">No time-blocked tasks for this day.</div>
              ) : (
                <div className="divide-y divide-border/50">
                  {scheduled.map((t) => (
                    <TaskListRow key={t.id} task={t} onToggle={() => toggleTask(t)} onEdit={() => openEdit(t.id)} showTime />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">Unscheduled</CardTitle>
              <Badge variant="secondary" className="rounded-full">{unscheduled.length}</Badge>
            </CardHeader>
            <CardContent className="p-0">
              {unscheduled.length === 0 ? (
                <div className="flex flex-col items-center px-5 py-8 text-center">
                  <Inbox strokeWidth={1.75} className="mb-2 h-5 w-5 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">All tasks are time-blocked.</p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {unscheduled.map((t) => (
                    <TaskListRow key={t.id} task={t} onToggle={() => toggleTask(t)} onEdit={() => openEdit(t.id)} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        taskId={editTaskId}
        defaultDate={selectedDate}
        defaultStartTime={newDefaults.startTime}
        defaultEndTime={newDefaults.endTime}
      />
    </div>
  );
};

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="flex items-center gap-4 p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon strokeWidth={2} className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="text-xl font-bold tabular-nums leading-tight">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{hint}</p>
      </div>
    </Card>
  );
}

function TaskListRow({
  task: t,
  onToggle,
  onEdit,
  showTime = false,
}: {
  task: Task;
  onToggle: () => void;
  onEdit: () => void;
  showTime?: boolean;
}) {
  const done = t.status === "Completed";
  return (
    <div className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40">
      <button
        type="button"
        onClick={onToggle}
        aria-label={done ? `Undo completion of ${t.title}` : `Mark ${t.title} complete`}
        className={cn(
          "flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full border transition-all",
          done
            ? "border-success bg-success text-success-foreground"
            : "border-border text-transparent hover:border-primary hover:bg-primary/10 hover:text-primary"
        )}
      >
        {done ? <CheckCircle strokeWidth={2.5} className="h-3.5 w-3.5" /> : <Circle strokeWidth={2} className="h-3.5 w-3.5" />}
      </button>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className={cn("block truncate text-sm font-medium", done ? "text-muted-foreground line-through" : "text-foreground")}>
          {t.title}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
          {showTime && t.startTime ? (
            <span className="inline-flex items-center gap-1">
              <Clock strokeWidth={2} className="h-3 w-3" />
              {formatTime(t.startTime)}{t.endTime ? ` – ${formatTime(t.endTime)}` : ""}
            </span>
          ) : (
            <span className="truncate">{t.category}</span>
          )}
        </span>
      </button>
      <Badge variant="outline" className="shrink-0 text-[10px]">{t.priority}</Badge>
    </div>
  );
}
