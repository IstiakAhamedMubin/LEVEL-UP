import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle,
  Circle,
  CalendarDays,
  Clock,
  ListTodo,
  Repeat,
} from "lucide-react";
import { addDays, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useMonthView, getWeekdayLabels } from "@/hooks/useDateNav";
import { useAppStore, taskOccursOn } from "@/stores/appStore";
import { TaskFormDialog } from "@/components/TaskFormDialog";
import { toast } from "@/components/ui/toast";
import type { Priority, Task } from "@/types";
import { PRIORITY_CONFIG } from "@/types";
import {
  toDateKey,
  today,
  formatTime,
  formatDuration,
  cn,
} from "@/lib/utils";

type View = "month" | "week" | "day";

const PRIORITY_CHIP: Record<Priority, string> = {
  High: "border-l-destructive bg-destructive/10 text-foreground",
  Medium: "border-l-warning bg-warning/10 text-foreground",
  Low: "border-l-muted-foreground/50 bg-secondary/70 text-muted-foreground",
};

const PRIORITY_DOT: Record<Priority, string> = {
  High: "bg-destructive",
  Medium: "bg-warning",
  Low: "bg-muted-foreground/50",
};

export const CalendarPage: React.FC = () => {
  const { tasks, settings, completeTask, undoCompleteTask } = useAppStore();
  const weekStart = settings.weekStart;

  const [view, setView] = React.useState<View>("month");
  const [selectedDate, setSelectedDate] = React.useState<Date>(() => today());
  const [createDate, setCreateDate] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editTaskId, setEditTaskId] = React.useState<string | null>(null);
  const [editOpen, setEditOpen] = React.useState(false);

  const month = useMonthView(today(), weekStart);
  const weekdayLabels = React.useMemo(() => getWeekdayLabels(weekStart), [weekStart]);

  const tasksOn = React.useCallback(
    (date: Date): Task[] => {
      const list = tasks.filter((t) => taskOccursOn(t, date));
      return list.sort((a, b) => {
        if ((a.startTime ?? "") === (b.startTime ?? "")) return a.title.localeCompare(b.title);
        return (a.startTime || "99:99").localeCompare(b.startTime || "99:99");
      });
    },
    [tasks]
  );

  const openCreate = (date: Date) => {
    setCreateDate(toDateKey(date));
    setCreateOpen(true);
    setEditOpen(false);
  };

  const openEdit = (taskId: string) => {
    setEditTaskId(taskId);
    setEditOpen(true);
  };

  const toggleTask = (t: Task) => {
    if (t.status === "Completed") {
      undoCompleteTask(t.id);
    } else {
      completeTask(t.id);
      toast({
        title: `+${PRIORITY_CONFIG[t.priority].xp} XP`,
        description: `"${t.title}" completed.`,
        type: "success",
      });
    }
  };

  const goToDay = (d: Date) => {
    setSelectedDate(d);
    setView("day");
  };

  const headerLabel =
    view === "month"
      ? format(month.view, "MMMM yyyy")
      : view === "week"
        ? `${format(startOfWeek(selectedDate, { weekStartsOn: weekStart }), "MMM d")} – ${format(endOfWeek(selectedDate, { weekStartsOn: weekStart }), "MMM d, yyyy")}`
        : format(selectedDate, "EEEE, MMM d, yyyy");

  const step = (dir: -1 | 1) => {
    if (view === "month") {
      dir === -1 ? month.prevMonth() : month.nextMonth();
    } else if (view === "week") {
      setSelectedDate((d) => addDays(d, dir * 7));
    } else {
      setSelectedDate((d) => addDays(d, dir));
    }
  };

  const goToday = () => {
    setSelectedDate(today());
    month.goToday();
  };

  const todayTasks = tasksOn(today());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="page-heading">Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View and schedule tasks across days, weeks and months — {todayTasks.length} task{todayTasks.length === 1 ? "" : "s"} today.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-border bg-card p-0.5" role="tablist" aria-label="Calendar view">
            {(["month", "week", "day"] as View[]).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-xs font-medium capitalize transition-all",
                  view === v ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <Button onClick={() => openCreate(view === "month" && !isSameMonth(selectedDate, month.view) ? today() : selectedDate)} className="gap-2">
            <Plus strokeWidth={2} className="h-4 w-4" /> New task
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        {/* Calendar toolbar */}
        <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => step(-1)} aria-label={`Previous ${view}`} className="h-8 w-8 p-0">
              <ChevronLeft strokeWidth={2} className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => step(1)} aria-label={`Next ${view}`} className="h-8 w-8 p-0">
              <ChevronRight strokeWidth={2} className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={goToday} className="h-8">
              Today
            </Button>
            <h2 className="ml-1 text-base font-semibold sm:text-lg">{headerLabel}</h2>
          </div>
          <div className="hidden items-center gap-3 text-[11px] text-muted-foreground sm:flex">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-destructive" /> High</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warning" /> Medium</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-muted-foreground/50" /> Low</span>
            <span className="flex items-center gap-1.5"><CheckCircle strokeWidth={2.5} className="h-3 w-3 text-success" /> Done</span>
          </div>
        </div>

        <CardContent className="p-0">
          {view === "month" && (
            <MonthView
              month={month}
              weekdayLabels={weekdayLabels}
              tasksOn={tasksOn}
              onEditTask={openEdit}
              onSelectDay={goToDay}
              onCreate={openCreate}
            />
          )}
          {view === "week" && (
            <WeekView
              anchor={selectedDate}
              weekStart={weekStart}
              tasksOn={tasksOn}
              onToggleTask={toggleTask}
              onEditTask={openEdit}
              onSelectDay={goToDay}
              onCreate={openCreate}
            />
          )}
          {view === "day" && (
            <DayView
              date={selectedDate}
              tasks={tasksOn(selectedDate)}
              onToggleTask={toggleTask}
              onEditTask={openEdit}
              onCreate={() => openCreate(selectedDate)}
            />
          )}
        </CardContent>
      </Card>

      {/* Upcoming summary for month view */}
      {view === "month" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <MiniStat label="Tasks this month" value={month.days.reduce((sum, d) => (isSameMonth(d, month.view) ? sum + tasksOn(d).length : sum), 0)} icon={ListTodo} />
          <MiniStat label="Completed this month" value={month.days.reduce((sum, d) => (isSameMonth(d, month.view) ? sum + tasksOn(d).filter((t) => t.status === "Completed").length : sum), 0)} icon={CheckCircle} />
          <MiniStat label="Scheduled today" value={todayTasks.length} icon={CalendarDays} />
        </div>
      )}

      <TaskFormDialog open={createOpen} onOpenChange={setCreateOpen} defaultDate={createDate ?? toDateKey(today())} />
      <TaskFormDialog open={editOpen} onOpenChange={setEditOpen} taskId={editTaskId} />
    </div>
  );
};

/* ---------- Month ---------- */

function MonthView({
  month,
  weekdayLabels,
  tasksOn,
  onEditTask,
  onSelectDay,
  onCreate,
}: {
  month: ReturnType<typeof useMonthView>;
  weekdayLabels: string[];
  tasksOn: (d: Date) => Task[];
  onEditTask: (id: string) => void;
  onSelectDay: (d: Date) => void;
  onCreate: (d: Date) => void;
}) {
  const todayKey = toDateKey(today());
  return (
    <div>
      <div className="grid grid-cols-7 border-b border-border/60 bg-secondary/30">
        {weekdayLabels.map((label) => (
          <div key={label} className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">{label.charAt(0)}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {month.days.map((d) => {
          const key = toDateKey(d);
          const dayTasks = tasksOn(d);
          const inMonth = isSameMonth(d, month.view);
          const isToday = key === todayKey;
          return (
            <div
              key={key}
              onClick={() => onSelectDay(d)}
              className={cn(
                "group relative flex min-h-[92px] cursor-pointer flex-col border-b border-r border-border/50 p-1.5 transition-colors sm:min-h-[118px] sm:p-2",
                !inMonth && "bg-secondary/20",
                isToday ? "bg-primary/[0.06]" : "hover:bg-accent/50"
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                    isToday
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                      : inMonth
                        ? "text-foreground"
                        : "text-muted-foreground/50"
                  )}
                >
                  {d.getDate()}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreate(d);
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-all hover:bg-primary/15 hover:text-primary focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label={`Add task on ${format(d, "MMMM d")}`}
                  title="Add task"
                >
                  <Plus strokeWidth={2.5} className="h-3 w-3" />
                </button>
              </div>

              {/* Desktop chips */}
              <div className="hidden space-y-1 sm:block">
                {dayTasks.slice(0, 3).map((t) => {
                  const done = t.status === "Completed";
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditTask(t.id);
                      }}
                      title={`${t.title}${t.startTime ? ` · ${formatTime(t.startTime)}` : ""}`}
                      className={cn(
                        "flex w-full items-center gap-1.5 truncate rounded-md border-l-2 px-1.5 py-1 text-left text-[11px] font-medium transition-opacity hover:opacity-80",
                        done ? "border-l-success bg-success/10 text-muted-foreground line-through" : PRIORITY_CHIP[t.priority]
                      )}
                    >
                      {done && <CheckCircle strokeWidth={2.5} className="h-3 w-3 shrink-0 text-success" />}
                      {!done && t.startTime && (
                        <span className="shrink-0 tabular-nums opacity-70">{formatTime(t.startTime).replace(/\s?[AP]M/i, "")}</span>
                      )}
                      <span className="truncate">{t.title}</span>
                    </button>
                  );
                })}
                {dayTasks.length > 3 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDay(d);
                    }}
                    className="px-1.5 text-[10px] font-medium text-muted-foreground hover:text-primary"
                  >
                    +{dayTasks.length - 3} more
                  </button>
                )}
              </div>

              {/* Mobile dots */}
              <div className="flex flex-wrap gap-1 sm:hidden">
                {dayTasks.slice(0, 4).map((t) => (
                  <span
                    key={t.id}
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      t.status === "Completed" ? "bg-success" : PRIORITY_DOT[t.priority]
                    )}
                  />
                ))}
                {dayTasks.length > 4 && <span className="text-[9px] leading-none text-muted-foreground">+{dayTasks.length - 4}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Week ---------- */

function WeekView({
  anchor,
  weekStart,
  tasksOn,
  onToggleTask,
  onEditTask,
  onSelectDay,
  onCreate,
}: {
  anchor: Date;
  weekStart: 0 | 1;
  tasksOn: (d: Date) => Task[];
  onToggleTask: (t: Task) => void;
  onEditTask: (id: string) => void;
  onSelectDay: (d: Date) => void;
  onCreate: (d: Date) => void;
}) {
  const start = startOfWeek(anchor, { weekStartsOn: weekStart });
  const end = endOfWeek(anchor, { weekStartsOn: weekStart });
  const days = eachDayOfInterval({ start, end });
  const todayKey = toDateKey(today());

  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[860px] grid-cols-7 divide-x divide-border/50">
        {days.map((d) => {
          const key = toDateKey(d);
          const dayTasks = tasksOn(d);
          const isToday = key === todayKey;
          return (
            <div key={key} className={cn("flex min-h-[320px] flex-col", isToday && "bg-primary/[0.04]")}>
              <div className="border-b border-border/50 px-3 py-3 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {format(d, "EEE")}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDay(d)}
                  className={cn(
                    "mx-auto mt-1 flex h-9 w-9 items-center justify-center rounded-full text-base font-bold transition-colors",
                    isToday ? "bg-primary text-primary-foreground shadow-md shadow-primary/30" : "hover:bg-accent"
                  )}
                  title="Open day view"
                >
                  {d.getDate()}
                </button>
                <div className="mt-1 text-[10px] text-muted-foreground">
                  {dayTasks.length === 0 ? "Free" : `${dayTasks.length} task${dayTasks.length === 1 ? "" : "s"}`}
                </div>
              </div>

              <div className="flex-1 space-y-1.5 p-2">
                {dayTasks.map((t) => {
                  const done = t.status === "Completed";
                  return (
                    <div
                      key={t.id}
                      className={cn(
                        "group flex items-start gap-1.5 rounded-lg border-l-2 p-1.5 transition-all hover:shadow-sm",
                        done ? "border-l-success bg-success/[0.07]" : PRIORITY_CHIP[t.priority]
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(t)}
                        aria-label={done ? `Undo completion of ${t.title}` : `Mark ${t.title} complete`}
                        className={cn(
                          "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors",
                          done
                            ? "border-success bg-success text-success-foreground"
                            : "border-border bg-background text-transparent hover:border-primary hover:text-primary"
                        )}
                      >
                        {done ? <CheckCircle strokeWidth={2.5} className="h-3 w-3" /> : <Circle strokeWidth={2} className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTask(t.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className={cn("block break-words text-xs font-medium leading-snug", done && "text-muted-foreground line-through")}>
                          {t.title}
                        </span>
                        {t.startTime && (
                          <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Clock strokeWidth={2} className="h-2.5 w-2.5" />
                            {formatTime(t.startTime)}
                            {t.recurrence.frequency !== "none" && <Repeat strokeWidth={2} className="ml-1 h-2.5 w-2.5" />}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onCreate(d)}
                className="m-2 flex items-center justify-center gap-1 rounded-lg border border-dashed border-border/70 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
              >
                <Plus strokeWidth={2} className="h-3 w-3" /> Add task
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Day ---------- */

function DayView({
  date,
  tasks,
  onToggleTask,
  onEditTask,
  onCreate,
}: {
  date: Date;
  tasks: Task[];
  onToggleTask: (t: Task) => void;
  onEditTask: (id: string) => void;
  onCreate: () => void;
}) {
  const completed = tasks.filter((t) => t.status === "Completed").length;
  return (
    <div className="p-4 sm:p-6">
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <CalendarDays strokeWidth={1.75} className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold">No tasks for this day</h3>
          <p className="mt-1 text-xs text-muted-foreground">Plan something meaningful, or enjoy the clear schedule.</p>
          <Button size="sm" onClick={onCreate} className="mt-4 gap-1.5">
            <Plus strokeWidth={2} className="h-3.5 w-3.5" /> Add task for {format(date, "MMM d")}
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{completed} of {tasks.length} completed</span>
            <span>{Math.round((completed / tasks.length) * 100)}% done</span>
          </div>
          {tasks.map((t) => {
            const done = t.status === "Completed";
            return (
              <div
                key={t.id}
                className={cn(
                  "group flex items-center gap-3 rounded-xl border p-3.5 transition-all",
                  done ? "border-success/25 bg-success/[0.05]" : "border-border/60 hover:border-primary/30 hover:bg-accent/40"
                )}
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(t)}
                  aria-label={done ? `Undo completion of ${t.title}` : `Mark ${t.title} complete`}
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all",
                    done
                      ? "border-success bg-success text-success-foreground"
                      : "border-border text-transparent hover:border-primary hover:bg-primary/10 hover:text-primary"
                  )}
                >
                  {done ? <CheckCircle strokeWidth={2.5} className="h-4 w-4" /> : <Circle strokeWidth={2} className="h-4 w-4" />}
                </button>

                <button type="button" onClick={() => onEditTask(t.id)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("text-sm font-medium", done ? "text-muted-foreground line-through" : "text-foreground")}>
                      {t.title}
                    </span>
                    <Badge variant="outline" className="text-[10px]">{t.priority}</Badge>
                    {t.recurrence.frequency !== "none" && (
                      <Badge variant="outline" className="gap-1 border-primary/25 bg-primary/10 text-[10px] text-primary">
                        <Repeat strokeWidth={2} className="h-2.5 w-2.5" /> {t.recurrence.frequency}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock strokeWidth={2} className="h-3 w-3" />
                      {t.startTime ? `${formatTime(t.startTime)}${t.endTime ? ` – ${formatTime(t.endTime)}` : ""}` : "All day"}
                    </span>
                    {t.estimatedDuration && <span>{formatDuration(t.estimatedDuration)}</span>}
                    <span>{t.category}</span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, icon: Icon }: { label: string; value: number; icon: React.ComponentType<React.SVGProps<SVGSVGElement>> }) {
  return (
    <Card className="flex items-center gap-4 p-4">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon strokeWidth={2} className="h-5 w-5" />
      </div>
      <div>
        <div className="text-xl font-bold tabular-nums">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </Card>
  );
}

