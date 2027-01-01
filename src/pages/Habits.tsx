import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Pencil,
  Flame,
  ChevronLeft,
  ChevronRight,
  Check,
  Bell,
  CalendarDays,
  Sparkles,
  Circle,
  Trophy,
} from "lucide-react";
import { addDays, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useAppStore } from "@/stores/appStore";
import type { Habit } from "@/types";
import { toDateKey, today, parseDateKey, formatDateKey, formatTime, cn } from "@/lib/utils";

const habitSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(200, "Name is too long"),
    description: z.string().max(500).optional(),
    frequency: z.enum(["daily", "weekdays", "weekly"]),
    targetDays: z.array(z.number()),
    startDate: z.string().min(1, "Start date is required"),
    reminderTime: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.frequency === "weekly" && v.targetDays.length === 0) {
      ctx.addIssue({ code: "custom", message: "Select at least one day", path: ["targetDays"] });
    }
  });

type HabitValues = z.infer<typeof habitSchema>;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

const FREQ_LABEL: Record<Habit["frequency"], string> = {
  daily: "Every day",
  weekdays: "Weekdays",
  weekly: "Selected days",
};

const FREQ_STYLE: Record<Habit["frequency"], string> = {
  daily: "border-primary/30 bg-primary/10 text-primary",
  weekdays: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  weekly: "border-warning/30 bg-warning/10 text-warning",
};

/** Days on which a habit is scheduled. */
function scheduledDays(h: Pick<Habit, "frequency" | "targetDays">): number[] {
  if (h.frequency === "daily") return ALL_DAYS;
  if (h.frequency === "weekdays") return WEEKDAYS;
  const valid = (h.targetDays ?? []).filter((d) => d >= 0 && d <= 6);
  return valid.length > 0 ? valid : ALL_DAYS;
}

function isScheduledOn(h: Pick<Habit, "frequency" | "targetDays" | "startDate">, date: Date): boolean {
  if (!scheduledDays(h).includes(date.getDay())) return false;
  const start = parseDateKey(h.startDate);
  if (!start) return true;
  return toDateKey(date) >= toDateKey(start);
}

/** Current streak counting only scheduled days; today is skipped (not broken) if not yet checked. */
function habitStreak(h: Habit, completedDates: Set<string>): number {
  const start = parseDateKey(h.startDate);
  const startKey = start ? toDateKey(start) : null;
  let d = today();
  if (isScheduledOn(h, d) && !completedDates.has(toDateKey(d))) {
    d = subDays(d, 1);
  }
  let streak = 0;
  for (let i = 0; i < 730; i++) {
    const key = toDateKey(d);
    if (startKey && key < startKey) break;
    if (isScheduledOn(h, d)) {
      if (completedDates.has(key)) streak++;
      else break;
    }
    d = subDays(d, 1);
  }
  return streak;
}

const EMPTY_VALUES: HabitValues = {
  name: "",
  description: "",
  frequency: "daily",
  targetDays: WEEKDAYS,
  startDate: "",
  reminderTime: "",
};

function habitToValues(h: Habit): HabitValues {
  return {
    name: h.name,
    description: h.description ?? "",
    frequency: h.frequency,
    targetDays: scheduledDays(h),
    startDate: h.startDate,
    reminderTime: h.reminderTime ?? "",
  };
}

const gridContainer = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const gridItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

export const HabitsPage: React.FC = () => {
  const {
    habits,
    habitCompletions,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleHabit,
    streak,
  } = useAppStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [viewDate, setViewDate] = React.useState<string>(() => toDateKey(today()));
  const todayKey = toDateKey(today());
  const isToday = viewDate === todayKey;

  const form = useForm<HabitValues>({
    resolver: zodResolver(habitSchema) as any,
    defaultValues: { ...EMPTY_VALUES, startDate: todayKey },
  });
  const frequency = form.watch("frequency");
  const targetDays = form.watch("targetDays") ?? [];

  const openCreate = React.useCallback(() => {
    setEditId(null);
    form.reset({ ...EMPTY_VALUES, startDate: toDateKey(today()) });
    setOpen(true);
  }, [form]);

  React.useEffect(() => {
    if (searchParams.get("new")) {
      openCreate();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openEdit = (habitId: string) => {
    const h = habits.find((x) => x.id === habitId);
    if (!h) return;
    setEditId(habitId);
    form.reset(habitToValues(h));
    setOpen(true);
  };

  const closeDialog = (next: boolean) => {
    setOpen(next);
    if (!next) setEditId(null);
  };

  const onSubmit = (values: HabitValues) => {
    const normalizedDays =
      values.frequency === "daily" ? ALL_DAYS : values.frequency === "weekdays" ? WEEKDAYS : [...values.targetDays].sort((a, b) => a - b);
    const input = {
      name: values.name.trim(),
      description: values.description?.trim() ?? "",
      frequency: values.frequency,
      targetDays: normalizedDays,
      startDate: values.startDate,
      reminderTime: values.reminderTime || undefined,
    };
    if (editId) {
      updateHabit(editId, input);
      toast({ title: "Habit updated", description: `"${input.name}" has been saved.`, type: "success" });
    } else {
      addHabit(input);
      toast({ title: "Habit created", description: `"${input.name}" is ready for daily check-ins.`, type: "success" });
    }
    setEditId(null);
    setOpen(false);
  };

  const viewDateObj = React.useMemo(() => parseDateKey(viewDate) ?? today(), [viewDate]);

  const completionsByDate = React.useMemo(() => {
    const map = new Map<string, Set<string>>();
    habitCompletions.forEach((c) => {
      const set = map.get(c.date) ?? new Set<string>();
      set.add(c.habitId);
      map.set(c.date, set);
    });
    return map;
  }, [habitCompletions]);

  const completionsForHabit = React.useMemo(() => {
    const map = new Map<string, Set<string>>();
    habitCompletions.forEach((c) => {
      const set = map.get(c.habitId) ?? new Set<string>();
      set.add(c.date);
      map.set(c.habitId, set);
    });
    return map;
  }, [habitCompletions]);

  const checkedToday = completionsByDate.get(viewDate) ?? new Set<string>();

  const scheduledToday = React.useMemo(
    () => habits.filter((h) => isScheduledOn(h, viewDateObj)),
    [habits, viewDateObj]
  );
  const notScheduledToday = React.useMemo(
    () => habits.filter((h) => !isScheduledOn(h, viewDateObj)),
    [habits, viewDateObj]
  );

  const doneCount = scheduledToday.filter((h) => checkedToday.has(h.id)).length;
  const dayPct = scheduledToday.length > 0 ? Math.round((doneCount / scheduledToday.length) * 100) : 0;

  const handleToggle = (h: Habit) => {
    if (viewDate > todayKey) return;
    const wasChecked = checkedToday.has(h.id);
    toggleHabit(h.id, viewDate);
    if (!wasChecked) {
      toast({ title: "Habit checked in", description: `"${h.name}" completed for ${formatDateKey(viewDate, "MMM d")}.`, type: "success" });
    }
  };

  const habitPendingDelete = deleteId ? habits.find((h) => h.id === deleteId) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="page-heading">Habits</h1>
          <p className="mt-1 text-sm text-muted-foreground">Build consistency with daily check-ins and streaks.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            <Button variant="ghost" size="sm" onClick={() => setViewDate(toDateKey(addDays(viewDateObj, -1)))} className="h-8 w-8 p-0" aria-label="Previous day">
              <ChevronLeft strokeWidth={2} className="h-4 w-4" />
            </Button>
            <button
              type="button"
              onClick={() => setViewDate(todayKey)}
              className="min-w-[128px] rounded-lg px-3 py-1 text-center transition-colors hover:bg-accent"
              title="Jump to today"
            >
              <span className="block text-sm font-semibold leading-tight">
                {isToday ? "Today" : formatDateKey(viewDate, "EEE, MMM d")}
              </span>
              <span className="block text-[10px] leading-tight text-muted-foreground">
                {formatDateKey(viewDate, "MMM d, yyyy")}
              </span>
            </button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewDate(toDateKey(addDays(viewDateObj, 1)))}
              className="h-8 w-8 p-0"
              aria-label="Next day"
              disabled={viewDate >= todayKey}
            >
              <ChevronRight strokeWidth={2} className="h-4 w-4" />
            </Button>
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus strokeWidth={2} className="h-4 w-4" /> New habit
          </Button>
        </div>
      </div>

      {!isToday && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/[0.07] px-4 py-2.5 text-xs">
          <span className="flex items-center gap-2 text-warning">
            <CalendarDays strokeWidth={2} className="h-4 w-4" />
            {viewDate > todayKey ? "You're viewing a future day — check-ins are disabled." : `Viewing ${formatDateKey(viewDate, "EEEE, MMMM d")}. You can still backfill check-ins.`}
          </span>
          <button type="button" onClick={() => setViewDate(todayKey)} className="shrink-0 font-semibold text-primary hover:underline">
            Back to today
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isToday ? "Today's check-ins" : "Check-ins"}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {doneCount}
                <span className="text-base font-medium text-muted-foreground"> / {scheduledToday.length}</span>
              </p>
            </div>
            <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Sparkles strokeWidth={2} className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-gradient-primary transition-all duration-500" style={{ width: `${dayPct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {scheduledToday.length === 0 ? "No habits scheduled for this day." : dayPct === 100 ? "All habits completed — perfect day!" : `${dayPct}% of scheduled habits complete`}
          </p>
        </Card>

        <Card className="flex items-center gap-4 p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warning/12 text-warning">
            <Flame strokeWidth={2} className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Current streak</p>
            <p className="text-2xl font-bold tabular-nums leading-tight">
              {streak.current} <span className="text-sm font-medium text-muted-foreground">{streak.current === 1 ? "day" : "days"}</span>
            </p>
            <p className="truncate text-xs text-muted-foreground">Longest: {streak.longest} days</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-success/12 text-success">
            <Trophy strokeWidth={2} className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Active habits</p>
            <p className="text-2xl font-bold tabular-nums leading-tight">{habits.length}</p>
            <p className="truncate text-xs text-muted-foreground">
              An active day = task, habit check-in or focus session
            </p>
          </div>
        </Card>
      </div>

      {/* Habits */}
      {habits.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/10 text-warning">
            <Flame strokeWidth={1.75} className="h-7 w-7" />
          </div>
          <h3 className="text-base font-semibold">No habits yet</h3>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            Build consistency with small daily actions. Create your first habit and start checking in.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {["Drink 2L water", "Read 20 pages", "Morning workout", "No social media before noon"].map((name) => (
              <Button
                key={name}
                variant="outline"
                size="sm"
                onClick={() => {
                  addHabit({ name, description: "", frequency: "daily", targetDays: ALL_DAYS, startDate: todayKey });
                  toast({ title: "Habit created", description: `"${name}" added.`, type: "success" });
                }}
              >
                {name}
              </Button>
            ))}
          </div>
          <Button onClick={openCreate} className="mt-4 gap-2">
            <Plus strokeWidth={2} className="h-4 w-4" /> Create custom habit
          </Button>
        </Card>
      ) : (
        <>
          {scheduledToday.length === 0 ? (
            <Card className="px-6 py-10 text-center">
              <p className="text-sm font-medium">No habits scheduled for {formatDateKey(viewDate, "EEEE, MMM d")}</p>
              <p className="mt-1 text-xs text-muted-foreground">Enjoy the rest day, or adjust a habit's schedule.</p>
            </Card>
          ) : (
            <motion.div variants={gridContainer} initial="hidden" animate="show" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {scheduledToday.map((h) => (
                <motion.div key={h.id} variants={gridItem}>
                  <HabitCard
                    habit={h}
                    viewDateObj={viewDateObj}
                    checked={checkedToday.has(h.id)}
                    completedDates={completionsForHabit.get(h.id) ?? new Set()}
                    currentStreak={habitStreak(h, completionsForHabit.get(h.id) ?? new Set())}
                    disabled={viewDate > todayKey}
                    onToggle={() => handleToggle(h)}
                    onEdit={() => openEdit(h.id)}
                    onDelete={() => setDeleteId(h.id)}
                  />
                </motion.div>
              ))}
            </motion.div>
          )}

          {notScheduledToday.length > 0 && (
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Not scheduled on {formatDateKey(viewDate, "EEEE")}
              </h2>
              <Card className="divide-y divide-border/50 overflow-hidden">
                {notScheduledToday.map((h) => (
                  <div key={h.id} className="flex items-center gap-3 px-4 py-2.5">
                    <Circle strokeWidth={2} className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                    <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{h.name}</span>
                    <span className="text-[11px] text-muted-foreground">{FREQ_LABEL[h.frequency]}</span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEdit(h.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={`Edit ${h.name}`}
                      >
                        <Pencil strokeWidth={2} className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(h.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Delete ${h.name}`}
                      >
                        <Trash2 strokeWidth={2} className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </>
      )}

      {/* Create / edit dialog */}
      <Dialog
        open={open}
        onOpenChange={closeDialog}
        title={editId ? "Edit habit" : "New habit"}
        description={editId ? "Update how and when this habit should be practiced." : "Small, repeatable actions compound over time."}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="habit-name" className="field-label">Habit name</label>
            <Input id="habit-name" {...form.register("name")} placeholder="e.g. Read 20 pages" autoFocus />
            {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="habit-description" className="field-label">Description</label>
            <Textarea id="habit-description" rows={2} {...form.register("description")} placeholder="Why does this habit matter?" className="min-h-[64px]" />
          </div>

          <div className="space-y-1.5">
            <span className="field-label">Frequency</span>
            <div className="grid grid-cols-3 gap-2">
              {(["daily", "weekdays", "weekly"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => form.setValue("frequency", f, { shouldDirty: true })}
                  aria-pressed={frequency === f}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-left text-sm transition-all",
                    frequency === f
                      ? "border-primary bg-primary/10 text-foreground shadow-sm"
                      : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <span className="block font-medium">{FREQ_LABEL[f]}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {f === "daily" ? "7 days / week" : f === "weekdays" ? "Mon – Fri" : "Custom days"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {frequency === "weekly" && (
            <div className="space-y-1.5">
              <span className="field-label">On these days</span>
              <div className="grid grid-cols-7 gap-1.5">
                {DAYS.map((day, i) => {
                  const active = targetDays.includes(i);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = active ? targetDays.filter((x) => x !== i) : [...targetDays, i];
                        form.setValue("targetDays", next, { shouldDirty: true, shouldValidate: true });
                      }}
                      className={cn(
                        "flex h-10 flex-col items-center justify-center rounded-lg border text-xs font-semibold transition-all",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                          : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      <span className="text-[10px] opacity-80">{DAY_LETTERS[i]}</span>
                      <span>{day.slice(0, 2)}</span>
                    </button>
                  );
                })}
              </div>
              {form.formState.errors.targetDays && (
                <p className="text-xs text-destructive">{form.formState.errors.targetDays.message}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="habit-start" className="field-label">Start date</label>
              <Input id="habit-start" type="date" {...form.register("startDate")} />
              {form.formState.errors.startDate && <p className="text-xs text-destructive">{form.formState.errors.startDate.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="habit-reminder" className="field-label">Daily reminder (optional)</label>
              <Input id="habit-reminder" type="time" {...form.register("reminderTime")} />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
            <Button type="button" variant="outline" onClick={() => closeDialog(false)}>Cancel</Button>
            <Button type="submit">{editId ? "Save changes" : "Create habit"}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete habit"
        description={
          habitPendingDelete
            ? `"${habitPendingDelete.name}" and its entire check-in history will be permanently removed.`
            : ""
        }
        confirmLabel="Delete habit"
        onConfirm={() => {
          if (deleteId) {
            const name = habitPendingDelete?.name;
            deleteHabit(deleteId);
            toast({ title: "Habit deleted", description: name ? `"${name}" was removed.` : undefined, type: "info" });
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */

function HabitCard({
  habit: h,
  viewDateObj,
  checked,
  completedDates,
  currentStreak,
  disabled,
  onToggle,
  onEdit,
  onDelete,
}: {
  habit: Habit;
  viewDateObj: Date;
  checked: boolean;
  completedDates: Set<string>;
  currentStreak: number;
  disabled: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const days = scheduledDays(h);
  const week = React.useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(viewDateObj, 6 - i);
      return {
        date: d,
        key: toDateKey(d),
        scheduled: isScheduledOn(h, d),
        done: completedDates.has(toDateKey(d)),
        isView: i === 6,
        isFuture: toDateKey(d) > toDateKey(today()),
      };
    });
  }, [viewDateObj, h, completedDates]);

  return (
    <Card
      className={cn(
        "group flex h-full flex-col overflow-hidden transition-all duration-300 hover:border-primary/30 hover:shadow-elegant",
        checked && "border-success/30"
      )}
    >
      <CardContent className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                checked ? "bg-success/15 text-success" : "bg-warning/12 text-warning"
              )}
            >
              <Flame strokeWidth={2} className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold leading-tight">{h.name}</h3>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{FREQ_LABEL[h.frequency]}</p>
            </div>
          </div>
          <Badge variant="outline" className={cn("shrink-0 text-[10px]", FREQ_STYLE[h.frequency])}>
            {h.frequency}
          </Badge>
        </div>

        {h.description && <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{h.description}</p>}

        {/* Schedule dots */}
        <div className="mt-4 flex items-center gap-1.5">
          {DAYS.map((d, i) => (
            <span
              key={d}
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-semibold",
                days.includes(i)
                  ? "bg-primary/12 text-primary"
                  : "bg-secondary/50 text-muted-foreground/40"
              )}
              title={days.includes(i) ? `Scheduled on ${d}` : `Not scheduled on ${d}`}
            >
              {DAY_LETTERS[i]}
            </span>
          ))}
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-warning">
            <Flame strokeWidth={2} className="h-3.5 w-3.5" />
            {currentStreak} {currentStreak === 1 ? "day" : "days"}
          </span>
        </div>

        {/* 7-day strip */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            <span>Last 7 days</span>
            <span>{week.filter((w) => w.done).length}/{week.filter((w) => w.scheduled).length} done</span>
          </div>
          <div className="flex items-center justify-between gap-1">
            {week.map((w) => (
              <div key={w.key} className="flex flex-col items-center gap-1">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-bold transition-all",
                    w.done
                      ? "border-success bg-success text-success-foreground"
                      : w.scheduled && !w.isFuture
                        ? "border-border bg-secondary/40 text-transparent"
                        : "border-dashed border-border/70 bg-transparent text-transparent",
                    w.isView && !w.done && "ring-2 ring-primary/40 ring-offset-1 ring-offset-card"
                  )}
                  title={`${formatDateKey(w.key, "EEE, MMM d")}${w.done ? " — completed" : w.scheduled ? " — scheduled" : " — rest day"}`}
                >
                  {w.done && <Check strokeWidth={3} className="h-3.5 w-3.5" />}
                </span>
                <span className={cn("text-[10px] font-medium", w.isView ? "text-foreground" : "text-muted-foreground/70")}>
                  {DAY_LETTERS[w.date.getDay()]}
                </span>
              </div>
            ))}
          </div>
        </div>

        {h.reminderTime && (
          <div className="mt-3 inline-flex items-center gap-1.5 self-start rounded-lg bg-secondary/60 px-2 py-1 text-[11px] text-muted-foreground">
            <Bell strokeWidth={2} className="h-3 w-3" /> Reminder at {formatTime(h.reminderTime)}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-border/60 pt-4">
          <Button
            onClick={onToggle}
            disabled={disabled || !isScheduledOn(h, viewDateObj)}
            variant={checked ? "secondary" : "default"}
            size="sm"
            className={cn("gap-1.5", checked && "border border-success/30 bg-success/10 text-success hover:bg-success/15")}
            aria-pressed={checked}
          >
            {checked ? <Check strokeWidth={2.5} className="h-4 w-4" /> : <Circle strokeWidth={2} className="h-4 w-4" />}
            {checked ? "Checked in" : "Check in"}
          </Button>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onEdit}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label={`Edit ${h.name}`}
              title="Edit habit"
            >
              <Pencil strokeWidth={2} className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Delete ${h.name}`}
              title="Delete habit"
            >
              <Trash2 strokeWidth={2} className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
