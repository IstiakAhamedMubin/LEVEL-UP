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
  Target,
  CalendarDays,
  CheckCircle2,
  Circle,
  Flag,
  Minus,
  Link2,
  X,
  Trophy,
  Clock,
  ListChecks,
  StickyNote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { ProgressBar } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { useAppStore } from "@/stores/appStore";
import { DEFAULT_CATEGORIES, PRIORITY_CONFIG } from "@/types";
import type { Category, Goal, GoalMilestone, Task } from "@/types";
import { generateId, toDateKey, today, addDays, daysUntilKey, formatDateKey, parseDateKey, cn } from "@/lib/utils";

const goalSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
    description: z.string().max(1000).optional(),
    category: z.string().min(1),
    startDate: z.string().min(1, "Start date is required"),
    targetDate: z.string().min(1, "Target date is required"),
    targetValue: z
      .string()
      .refine((v) => Number.isFinite(Number(v)) && Number(v) >= 1, "Target must be at least 1"),
    status: z.enum(["Active", "Paused", "Completed", "Archived"]),
    notes: z.string().max(2000).optional(),
  })
  .refine((v) => !v.startDate || !v.targetDate || v.targetDate >= v.startDate, {
    message: "Target date must be on or after the start date",
    path: ["targetDate"],
  });

type GoalValues = z.infer<typeof goalSchema>;

const STATUS_STYLES: Record<Goal["status"], string> = {
  Active: "border-primary/30 bg-primary/10 text-primary",
  Paused: "border-warning/30 bg-warning/10 text-warning",
  Completed: "border-success/30 bg-success/10 text-success",
  Archived: "border-border bg-secondary text-muted-foreground",
};

const EMPTY_GOAL: GoalValues = {
  title: "",
  description: "",
  category: "Personal",
  startDate: "",
  targetDate: "",
  targetValue: "10",
  status: "Active",
  notes: "",
};

function defaultGoalValues(): GoalValues {
  const now = today();
  return {
    ...EMPTY_GOAL,
    startDate: toDateKey(now),
    targetDate: toDateKey(addDays(now, 30)),
  };
}

function goalToValues(g: Goal): GoalValues {
  return {
    title: g.title,
    description: g.description ?? "",
    category: g.category,
    startDate: g.startDate,
    targetDate: g.targetDate,
    targetValue: String(g.targetValue),
    status: g.status,
    notes: g.notes ?? "",
  };
}

function dueLabel(targetDate: string): string {
  const days = daysUntilKey(targetDate);
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `${days} days left`;
}

const listContainer = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};
const listItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

export const GoalsPage: React.FC = () => {
  const { goals, tasks, addGoal, updateGoal, deleteGoal, updateGoalProgress, toggleGoalMilestone } = useAppStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [viewingId, setViewingId] = React.useState<string | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<Goal["status"] | "All">("All");

  const form = useForm<GoalValues>({
    resolver: zodResolver(goalSchema) as any,
    defaultValues: defaultGoalValues(),
  });

  // Deep links: /goals?new=1 and /goals?goal=<id>
  React.useEffect(() => {
    const newParam = searchParams.get("new");
    const goalParam = searchParams.get("goal");
    if (newParam) {
      openCreate();
      setSearchParams({}, { replace: true });
    } else if (goalParam) {
      if (goals.some((g) => g.id === goalParam)) setViewingId(goalParam);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openCreate = () => {
    setEditId(null);
    form.reset(defaultGoalValues());
    setOpen(true);
  };

  const openEdit = (goalId: string) => {
    const g = goals.find((x) => x.id === goalId);
    if (!g) return;
    setEditId(goalId);
    form.reset(goalToValues(g));
    setOpen(true);
  };

  const onSubmit = (values: GoalValues) => {
    const targetValue = Math.max(1, Math.round(Number(values.targetValue)) || 1);
    const base = {
      title: values.title.trim(),
      description: values.description?.trim() ?? "",
      category: values.category as Category,
      startDate: values.startDate,
      targetDate: values.targetDate,
      targetValue,
      status: values.status,
      notes: values.notes?.trim() ?? "",
    };

    if (editId) {
      const existing = goals.find((g) => g.id === editId);
      // Preserve existing progress and milestones; only clamp progress to the new target.
      updateGoal(editId, {
        ...base,
        currentProgress: existing ? Math.min(existing.currentProgress, targetValue) : 0,
        milestones: existing?.milestones ?? [],
      });
      toast({ title: "Goal updated", description: `"${base.title}" has been saved.`, type: "success" });
    } else {
      addGoal({ ...base, currentProgress: 0, milestones: [] });
      toast({ title: "Goal created", description: `"${base.title}" is now being tracked.`, type: "success" });
    }
    setEditId(null);
    setOpen(false);
  };

  const closeDialog = (next: boolean) => {
    setOpen(next);
    if (!next) setEditId(null);
  };

  const viewingGoal = viewingId ? goals.find((g) => g.id === viewingId) ?? null : null;
  const goalPendingDelete = deleteId ? goals.find((g) => g.id === deleteId) : null;

  const filteredGoals = React.useMemo(
    () => (statusFilter === "All" ? goals : goals.filter((g) => g.status === statusFilter)),
    [goals, statusFilter]
  );

  const counts = React.useMemo(
    () => ({
      active: goals.filter((g) => g.status === "Active").length,
      completed: goals.filter((g) => g.status === "Completed").length,
      avgProgress:
        goals.length > 0
          ? Math.round(
              (goals.reduce((sum, g) => sum + (g.targetValue > 0 ? Math.min(1, g.currentProgress / g.targetValue) : 0), 0) /
                goals.length) *
                100
            )
          : 0,
    }),
    [goals]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="page-heading">Goals</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Set short-term and long-term goals, break them into milestones and track real progress.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-border bg-card p-0.5">
            {(["All", "Active", "Paused", "Completed", "Archived"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  statusFilter === s
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus strokeWidth={2} className="h-4 w-4" /> New goal
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      {goals.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard icon={Target} title="Active goals" value={String(counts.active)} hint={`${goals.length} total`} />
          <SummaryCard icon={Trophy} title="Completed" value={String(counts.completed)} hint="Goals achieved" />
          <SummaryCard icon={ListChecks} title="Average progress" value={`${counts.avgProgress}%`} hint="Across all goals" />
        </div>
      )}

      {/* Grid */}
      {goals.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Target strokeWidth={1.75} className="h-7 w-7" />
          </div>
          <h3 className="text-base font-semibold">No goals yet</h3>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            Create your first goal to start tracking progress and celebrate milestones.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {[
              { title: "Solve 100 DSA problems", target: 100, days: 60 },
              { title: "Read 12 books this year", target: 12, days: 90 },
              { title: "Ship 3 portfolio projects", target: 3, days: 45 },
            ].map((tpl) => (
              <Button
                key={tpl.title}
                variant="outline"
                size="sm"
                onClick={() => {
                  addGoal({
                    title: tpl.title,
                    description: "",
                    category: "Personal",
                    startDate: toDateKey(today()),
                    targetDate: toDateKey(addDays(today(), tpl.days)),
                    targetValue: tpl.target,
                    currentProgress: 0,
                    status: "Active",
                    notes: "",
                    milestones: [],
                  });
                  toast({ title: "Goal created", description: `"${tpl.title}" added.`, type: "success" });
                }}
              >
                {tpl.title}
              </Button>
            ))}
          </div>
          <Button onClick={openCreate} className="mt-4 gap-2">
            <Plus strokeWidth={2} className="h-4 w-4" /> Create custom goal
          </Button>
        </Card>
      ) : filteredGoals.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-sm font-medium">No {statusFilter.toLowerCase()} goals</p>
          <p className="mt-1 text-xs text-muted-foreground">Try a different status filter.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setStatusFilter("All")}>
            Show all goals
          </Button>
        </Card>
      ) : (
        <motion.div
          variants={listContainer}
          initial="hidden"
          animate="show"
          className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredGoals.map((g) => (
            <motion.div key={g.id} variants={listItem}>
              <GoalCard
                goal={g}
                linkedTasks={tasks.filter((t) => t.linkedGoalId === g.id)}
                onView={() => setViewingId(g.id)}
                onEdit={() => openEdit(g.id)}
                onDelete={() => setDeleteId(g.id)}
              />
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Detail dialog */}
      <Dialog
        open={!!viewingGoal}
        onOpenChange={(v) => !v && setViewingId(null)}
        title={viewingGoal?.title}
        description={viewingGoal ? `${viewingGoal.category} · ${dueLabel(viewingGoal.targetDate)}` : undefined}
        size="xl"
      >
        {viewingGoal && (
          <GoalDetail
            goal={viewingGoal}
            linkedTasks={tasks.filter((t) => t.linkedGoalId === viewingGoal.id)}
            onProgress={(value) => updateGoalProgress(viewingGoal.id, value)}
            onToggleMilestone={(mid) => toggleGoalMilestone(viewingGoal.id, mid)}
            onAddMilestone={(title) => {
              const next: GoalMilestone = { id: generateId(), title, completed: false };
              updateGoal(viewingGoal.id, { milestones: [...viewingGoal.milestones, next] });
            }}
            onDeleteMilestone={(mid) =>
              updateGoal(viewingGoal.id, { milestones: viewingGoal.milestones.filter((m) => m.id !== mid) })
            }
            onStatusChange={(status) => updateGoal(viewingGoal.id, { status })}
            onEdit={() => {
              const id = viewingGoal.id;
              setViewingId(null);
              openEdit(id);
            }}
            onDelete={() => {
              const id = viewingGoal.id;
              setViewingId(null);
              setDeleteId(id);
            }}
          />
        )}
      </Dialog>

      {/* Create / edit dialog */}
      <Dialog
        open={open}
        onOpenChange={closeDialog}
        title={editId ? "Edit goal" : "New goal"}
        description={editId ? "Update the goal details. Progress and milestones are preserved." : "Define a measurable outcome and a realistic deadline."}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="goal-title" className="field-label">Goal title</label>
            <Input id="goal-title" {...form.register("title")} placeholder="e.g. Solve 100 DSA problems" autoFocus />
            {form.formState.errors.title && <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="goal-category" className="field-label">Category</label>
              <select id="goal-category" {...form.register("category")} className="field-input">
                {DEFAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="goal-status" className="field-label">Status</label>
              <select id="goal-status" {...form.register("status")} className="field-input">
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="goal-description" className="field-label">Description</label>
            <Textarea id="goal-description" rows={2} {...form.register("description")} placeholder="Why does this goal matter?" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="goal-start" className="field-label">Start date</label>
              <Input id="goal-start" type="date" {...form.register("startDate")} />
              {form.formState.errors.startDate && <p className="text-xs text-destructive">{form.formState.errors.startDate.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="goal-target" className="field-label">Target date</label>
              <Input id="goal-target" type="date" {...form.register("targetDate")} />
              {form.formState.errors.targetDate && <p className="text-xs text-destructive">{form.formState.errors.targetDate.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="goal-value" className="field-label">Target value</label>
              <Input id="goal-value" type="number" min={1} {...form.register("targetValue")} placeholder="e.g. 100" />
              {form.formState.errors.targetValue && <p className="text-xs text-destructive">{form.formState.errors.targetValue.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="goal-notes" className="field-label">Notes</label>
            <Textarea id="goal-notes" rows={2} {...form.register("notes")} placeholder="Strategy, reminders, resources…" />
          </div>

          <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
            <Button type="button" variant="outline" onClick={() => closeDialog(false)}>Cancel</Button>
            <Button type="submit">{editId ? "Save changes" : "Create goal"}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete goal"
        description={
          goalPendingDelete
            ? `"${goalPendingDelete.title}" and its milestones will be permanently removed. Linked tasks will be kept but unlinked.`
            : ""
        }
        confirmLabel="Delete goal"
        onConfirm={() => {
          if (deleteId) {
            const title = goalPendingDelete?.title;
            deleteGoal(deleteId);
            toast({ title: "Goal deleted", description: title ? `"${title}" was removed.` : undefined, type: "info" });
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */

function SummaryCard({
  icon: Icon,
  title,
  value,
  hint,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="flex items-center gap-4 p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon strokeWidth={2} className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        <p className="text-xl font-bold tabular-nums leading-tight">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{hint}</p>
      </div>
    </Card>
  );
}

function GoalCard({
  goal: g,
  linkedTasks,
  onView,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  linkedTasks: Task[];
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const pctRaw = g.targetValue > 0 ? (g.currentProgress / g.targetValue) * 100 : 0;
  const progressPct = Math.round(Math.min(100, pctRaw));
  const doneMilestones = g.milestones.filter((m) => m.completed).length;
  const completedLinked = linkedTasks.filter((t) => t.status === "Completed").length;
  const days = daysUntilKey(g.targetDate);
  const overdue = days < 0 && g.status !== "Completed" && g.status !== "Archived";
  const targetDate = parseDateKey(g.targetDate);

  return (
    <Card
      className="group flex h-full cursor-pointer flex-col overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elegant-hover"
      onClick={onView}
    >
      <CardContent className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Target strokeWidth={2} className="h-4 w-4" />
            </span>
            <span className="truncate rounded-md bg-secondary/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {g.category}
            </span>
          </div>
          <Badge variant="outline" className={cn("shrink-0", STATUS_STYLES[g.status])}>
            {g.status}
          </Badge>
        </div>

        <h3 className="mt-3 line-clamp-2 text-[15px] font-semibold leading-snug">{g.title}</h3>
        {g.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{g.description}</p>
        )}

        <div className="mt-4">
          <div className="mb-1.5 flex items-baseline justify-between text-xs">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-semibold tabular-nums">
              {g.currentProgress} <span className="font-normal text-muted-foreground">/ {g.targetValue}</span>
              <span className="ml-1.5 text-primary">{progressPct}%</span>
            </span>
          </div>
          <ProgressBar value={pctRaw} />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
          <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-destructive")}>
            <Clock strokeWidth={2} className="h-3 w-3" />
            {g.status === "Completed" || g.status === "Archived"
              ? formatDateKey(g.targetDate, "MMM d, yyyy")
              : dueLabel(g.targetDate)}
          </span>
          {targetDate && g.status !== "Completed" && g.status !== "Archived" && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays strokeWidth={2} className="h-3 w-3" />
              {formatDateKey(g.targetDate, "MMM d")}
            </span>
          )}
          {g.milestones.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <ListChecks strokeWidth={2} className="h-3 w-3" />
              {doneMilestones}/{g.milestones.length} milestones
            </span>
          )}
          {linkedTasks.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Link2 strokeWidth={2} className="h-3 w-3" />
              {completedLinked}/{linkedTasks.length} tasks
            </span>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
          <span className="text-[11px] text-muted-foreground">Open details</span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label={`Edit ${g.title}`}
              title="Edit goal"
            >
              <Pencil strokeWidth={2} className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Delete ${g.title}`}
              title="Delete goal"
            >
              <Trash2 strokeWidth={2} className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function GoalDetail({
  goal: g,
  linkedTasks,
  onProgress,
  onToggleMilestone,
  onAddMilestone,
  onDeleteMilestone,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  linkedTasks: Task[];
  onProgress: (value: number) => void;
  onToggleMilestone: (milestoneId: string) => void;
  onAddMilestone: (title: string) => void;
  onDeleteMilestone: (milestoneId: string) => void;
  onStatusChange: (status: Goal["status"]) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [milestoneTitle, setMilestoneTitle] = React.useState("");
  const [progressInput, setProgressInput] = React.useState(String(g.currentProgress));

  React.useEffect(() => {
    setProgressInput(String(g.currentProgress));
  }, [g.currentProgress]);

  const pct = g.targetValue > 0 ? Math.min(100, (g.currentProgress / g.targetValue) * 100) : 0;
  const clamp = (n: number) => Math.max(0, Math.min(g.targetValue, n));

  const commitProgress = () => {
    const n = Number(progressInput);
    if (Number.isFinite(n)) {
      onProgress(clamp(Math.round(n)));
    } else {
      setProgressInput(String(g.currentProgress));
    }
  };

  const addMilestone = () => {
    const title = milestoneTitle.trim();
    if (!title) return;
    onAddMilestone(title);
    setMilestoneTitle("");
  };

  return (
    <div className="space-y-6">
      {/* Progress */}
      <div className="rounded-xl border border-border/70 bg-secondary/30 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Progress</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums">
              {g.currentProgress}
              <span className="text-base font-medium text-muted-foreground"> / {g.targetValue}</span>
              <span className="ml-2 text-base font-semibold text-primary">{Math.round(pct)}%</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" className="h-8 w-8 p-0" onClick={() => onProgress(clamp(g.currentProgress - 1))} aria-label="Decrease progress by 1" disabled={g.currentProgress <= 0}>
              <Minus strokeWidth={2} className="h-3.5 w-3.5" />
            </Button>
            <Input
              type="number"
              min={0}
              max={g.targetValue}
              value={progressInput}
              onChange={(e) => setProgressInput(e.target.value)}
              onBlur={commitProgress}
              onKeyDown={(e) => e.key === "Enter" && commitProgress()}
              className="h-8 w-20 text-center text-sm tabular-nums"
              aria-label="Set current progress"
            />
            <Button size="sm" variant="outline" className="h-8 w-8 p-0" onClick={() => onProgress(clamp(g.currentProgress + 1))} aria-label="Increase progress by 1" disabled={g.currentProgress >= g.targetValue}>
              <Plus strokeWidth={2} className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="secondary" className="h-8" onClick={() => onProgress(clamp(g.currentProgress + 1))} disabled={g.currentProgress >= g.targetValue}>
              Log +1
            </Button>
          </div>
        </div>
        <ProgressBar value={pct} className="mt-3" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays strokeWidth={2} className="h-3.5 w-3.5" />
            {formatDateKey(g.startDate, "MMM d, yyyy")} → {formatDateKey(g.targetDate, "MMM d, yyyy")}
          </span>
          <span className="inline-flex items-center gap-2">
            <span>Status</span>
            <select
              value={g.status}
              onChange={(e) => onStatusChange(e.target.value as Goal["status"])}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              aria-label="Goal status"
            >
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
              <option value="Completed">Completed</option>
              <option value="Archived">Archived</option>
            </select>
          </span>
        </div>
      </div>

      {g.description && <p className="text-sm leading-relaxed text-muted-foreground">{g.description}</p>}

      {/* Milestones */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Flag strokeWidth={2} className="h-4 w-4 text-primary" /> Milestones
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {g.milestones.filter((m) => m.completed).length}/{g.milestones.length}
            </span>
          </h3>
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70">
          {g.milestones.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs text-muted-foreground">
              No milestones yet. Break this goal into smaller checkpoints.
            </p>
          ) : (
            <div className="divide-y divide-border/50">
              {g.milestones.map((m) => (
                <div key={m.id} className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent/40">
                  <button
                    type="button"
                    onClick={() => onToggleMilestone(m.id)}
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all",
                      m.completed
                        ? "border-success bg-success text-success-foreground"
                        : "border-border text-transparent hover:border-primary hover:text-primary"
                    )}
                    aria-label={m.completed ? `Mark "${m.title}" as incomplete` : `Mark "${m.title}" complete`}
                    aria-pressed={m.completed}
                  >
                    {m.completed ? <CheckCircle2 strokeWidth={2.5} className="h-3.5 w-3.5" /> : <Circle strokeWidth={2} className="h-3.5 w-3.5" />}
                  </button>
                  <button type="button" onClick={() => onToggleMilestone(m.id)} className="min-w-0 flex-1 text-left">
                    <span className={cn("block truncate text-sm", m.completed ? "text-muted-foreground line-through" : "font-medium text-foreground")}>
                      {m.title}
                    </span>
                    {m.completed && m.completedAt && (
                      <span className="text-[10px] text-success">Completed {formatDateKey(toDateKey(new Date(m.completedAt)), "MMM d, yyyy")}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMilestone(m.id)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                    aria-label={`Delete milestone "${m.title}"`}
                    title="Delete milestone"
                  >
                    <X strokeWidth={2} className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 border-t border-border/60 bg-secondary/30 px-3 py-2.5">
            <Input
              value={milestoneTitle}
              onChange={(e) => setMilestoneTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addMilestone();
                }
              }}
              placeholder="Add a milestone…"
              className="h-9 flex-1 bg-background"
              aria-label="New milestone title"
            />
            <Button type="button" size="sm" onClick={addMilestone} disabled={!milestoneTitle.trim()} className="gap-1.5">
              <Plus strokeWidth={2} className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>
      </div>

      {/* Notes */}
      {g.notes && (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <StickyNote strokeWidth={2} className="h-4 w-4 text-warning" /> Notes
          </h3>
          <p className="whitespace-pre-wrap rounded-xl border border-border/70 bg-secondary/30 p-3.5 text-sm text-muted-foreground">
            {g.notes}
          </p>
        </div>
      )}

      {/* Linked tasks */}
      {linkedTasks.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Link2 strokeWidth={2} className="h-4 w-4 text-sky-500" /> Linked tasks
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {linkedTasks.filter((t) => t.status === "Completed").length}/{linkedTasks.length} done
            </span>
          </h3>
          <div className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/70">
            {linkedTasks.map((t) => (
              <div key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                {t.status === "Completed" ? (
                  <CheckCircle2 strokeWidth={2.5} className="h-4 w-4 shrink-0 text-success" />
                ) : (
                  <Circle strokeWidth={2} className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span className={cn("min-w-0 flex-1 truncate text-sm", t.status === "Completed" ? "text-muted-foreground line-through" : "text-foreground")}>
                  {t.title}
                </span>
                <span className="shrink-0 text-[10px] text-muted-foreground">{formatDateKey(t.date, "MMM d")}</span>
                <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  +{PRIORITY_CONFIG[t.priority].xp} XP
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onDelete}>
          <Trash2 strokeWidth={2} className="h-4 w-4" /> Delete goal
        </Button>
        <Button onClick={onEdit} className="gap-2">
          <Pencil strokeWidth={2} className="h-4 w-4" /> Edit goal
        </Button>
      </div>
    </div>
  );
}
