import { QuickAdd } from "@/components/QuickAdd";
import { taskOccursOn } from "@/stores/appStore";
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  List,
  LayoutGrid,
  Calendar as CalendarIcon,
  CheckCircle,
  Circle,
  Trash2,
  Copy,
  Pencil,
  Repeat,
  Target,
  Bell,
  Clock,
  Flag,
  X,
  FilterX,
  SlidersHorizontal,
} from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TaskFormDialog } from "@/components/TaskFormDialog";
import { toast } from "@/components/ui/toast";
import { useAppStore } from "@/stores/appStore";
import { DEFAULT_CATEGORIES, PRIORITY_CONFIG } from "@/types";
import type { Priority, Task, TaskStatus } from "@/types";
import { formatTime, formatDuration, formatDateKey, daysUntilKey, cn, toDateKey, today } from "@/lib/utils";

type ViewMode = "list" | "grid";

const STATUS_TABS: Array<{ value: TaskStatus | "All"; label: string }> = [
  { value: "All", label: "All" },
  { value: "Pending", label: "Pending" },
  { value: "In Progress", label: "In Progress" },
  { value: "Completed", label: "Completed" },
  { value: "Missed", label: "Missed" },
];

const PRIORITY_STYLES: Record<Priority, string> = {
  High: "border-destructive/30 bg-destructive/10 text-destructive",
  Medium: "border-warning/30 bg-warning/10 text-warning",
  Low: "border-border bg-secondary text-muted-foreground",
};

const STATUS_STYLES: Record<TaskStatus, string> = {
  Pending: "border-border bg-secondary/60 text-muted-foreground",
  "In Progress": "border-sky-500/30 bg-sky-500/10 text-sky-500",
  Completed: "border-success/30 bg-success/10 text-success",
  Missed: "border-destructive/30 bg-destructive/10 text-destructive",
};

const PRIORITY_ORDER: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

function dateLabel(date: string): string {
  const diff = daysUntilKey(date);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return formatDateKey(date, "EEE, MMM d");
}

export const TasksPage: React.FC = () => {
  const {
    tasks,
    deleteTask,
    duplicateTask,
    completeTask,
    undoCompleteTask,
  } = useAppStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [view, setView] = React.useState<ViewMode>("list");
  const [search, setSearch] = React.useState("");
  const [filterDate, setFilterDate] = React.useState("");
  const [filterCategory, setFilterCategory] = React.useState("All");
  const [filterPriority, setFilterPriority] = React.useState<Priority | "All">("All");
  const [filterStatus, setFilterStatus] = React.useState<TaskStatus | "All">("All");
  const [sortBy, setSortBy] = React.useState<"time" | "priority" | "created" | "deadline">("time");
  const [showFilters, setShowFilters] = React.useState(false);
  const [scope, setScope] = React.useState<"All" | "Today" | "Overdue" | "Upcoming">("All");

  // Deep-link support from the command palette / top bar / dashboard.
  React.useEffect(() => {
    const newParam = searchParams.get("new");
    const editParam = searchParams.get("edit");
    if (newParam) {
      setEditId(null);
      setOpen(true);
      setSearchParams({}, { replace: true });
    } else if (editParam) {
      if (tasks.some((t) => t.id === editParam)) {
        setEditId(editParam);
        setOpen(true);
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, tasks]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (q && !`${t.title} ${t.description} ${t.notes ?? ""} ${t.category}`.toLowerCase().includes(q)) return false;
        const key = toDateKey(today());
        if (scope === "Today" && !taskOccursOn(t, today())) return false;
        if (scope === "Overdue" && !(t.date < key && t.status !== "Completed" && t.recurrence.frequency === "none")) return false;
        if (scope === "Upcoming" && !(t.date > key && t.status !== "Completed")) return false;
        if (filterDate && t.date !== filterDate) return false;
        if (filterCategory !== "All" && t.category !== filterCategory) return false;
        if (filterPriority !== "All" && t.priority !== filterPriority) return false;
        if (filterStatus !== "All" && t.status !== filterStatus) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "time") {
          return `${a.date}${a.startTime ?? "99:99"}`.localeCompare(`${b.date}${b.startTime ?? "99:99"}`);
        }
        if (sortBy === "priority") return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        if (sortBy === "deadline") {
          if (!a.deadline && !b.deadline) return 0;
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          return a.deadline.localeCompare(b.deadline);
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [tasks, search, filterDate, filterCategory, filterPriority, filterStatus, sortBy, scope]);

  const activeFilterCount =
    (filterDate ? 1 : 0) + (filterCategory !== "All" ? 1 : 0) + (filterPriority !== "All" ? 1 : 0) + (filterStatus !== "All" ? 1 : 0);

  const clearFilters = () => {
    setScope("All");
    setSearch("");
    setFilterDate("");
    setFilterCategory("All");
    setFilterPriority("All");
    setFilterStatus("All");
  };

  const openNew = () => {
    setEditId(null);
    setOpen(true);
  };

  const openEdit = (id: string) => {
    setEditId(id);
    setOpen(true);
  };

  const handleToggle = (t: Task) => {
    if (t.status === "Completed") {
      undoCompleteTask(t.id);
      toast({ title: "Task reopened", description: `"${t.title}" moved back to pending.`, type: "info" });
    } else {
      completeTask(t.id);
      const xp = PRIORITY_CONFIG[t.priority].xp;
      toast({ title: `+${xp} XP`, description: `"${t.title}" completed.`, type: "success" });
    }
  };

  const handleDuplicate = (t: Task) => {
    duplicateTask(t.id);
    toast({ title: "Task duplicated", description: `"${t.title}" copied.`, type: "success" });
  };

  const taskPendingDelete = deleteId ? tasks.find((t) => t.id === deleteId) : null;

  const counts = React.useMemo(
    () => ({
      total: tasks.length,
      completed: tasks.filter((t) => t.status === "Completed").length,
      pending: tasks.filter((t) => t.status === "Pending" || t.status === "In Progress").length,
      missed: tasks.filter((t) => t.status === "Missed").length,
    }),
    [tasks]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-heading">My Tasks</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage, schedule and complete your tasks — {counts.completed} done, {counts.pending} in progress, {counts.missed} missed.
          </p>
        </div>
        <Button onClick={openNew} className="gap-2 self-start sm:self-auto">
          <Plus strokeWidth={2} className="h-4 w-4" /> New task
        </Button>
      </div>

      <QuickAdd />

      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="Task views">
        {(["All", "Today", "Overdue", "Upcoming"] as const).map((s) => (
          <button key={s} type="button" role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={`relative px-4 py-2 text-sm font-medium ${scope === s ? "text-foreground" : "text-muted-foreground"}`}>
            {s}
            {scope === s && <motion.span layoutId="task-scope" className="absolute inset-x-2 bottom-0 h-0.5 bg-primary" />}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-sm">
            <Search strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tasks…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-9"
              aria-label="Search tasks"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X strokeWidth={2} className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilterStatus(tab.value)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  filterStatus === tab.value
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                    : "bg-secondary/60 text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={showFilters ? "secondary" : "outline"}
              size="sm"
              className="gap-1.5"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal strokeWidth={2} className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </Button>
            <div className="flex items-center rounded-xl border border-border bg-background p-0.5">
              <button
                type="button"
                onClick={() => setView("list")}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                  view === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                aria-label="List view"
                aria-pressed={view === "list"}
              >
                <List strokeWidth={2} className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setView("grid")}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                  view === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                aria-label="Grid view"
                aria-pressed={view === "grid"}
              >
                <LayoutGrid strokeWidth={2} className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="mt-4 flex flex-wrap items-end gap-3 border-t border-border/60 pt-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="filter-category" className="field-label">Category</label>
              <select id="filter-category" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="field-input w-48">
                <option value="All">All categories</option>
                {DEFAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="filter-priority" className="field-label">Priority</label>
              <select id="filter-priority" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as Priority | "All")} className="field-input w-36">
                <option value="All">All priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="filter-date" className="field-label">Date</label>
              <Input id="filter-date" type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="w-40" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="filter-sort" className="field-label">Sort by</label>
              <select id="filter-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="field-input w-40">
                <option value="time">Date &amp; time</option>
                <option value="priority">Priority</option>
                <option value="created">Newest first</option>
                <option value="deadline">Deadline</option>
              </select>
            </div>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={() => { setFilterDate(""); setFilterCategory("All"); setFilterPriority("All"); }} className="gap-1.5 text-muted-foreground">
                <FilterX strokeWidth={2} className="h-4 w-4" /> Reset filters
              </Button>
            )}
          </motion.div>
        )}
      </Card>

      {/* Result count */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{filtered.length}</span> of {tasks.length} task{tasks.length !== 1 ? "s" : ""}
        </span>
        {(search || filterDate || activeFilterCount > 0) && (
          <button type="button" onClick={clearFilters} className="text-xs font-medium text-primary hover:underline">
            Clear all filters
          </button>
        )}
      </div>

      {/* Empty states */}
      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            {tasks.length === 0 ? <CheckCircle strokeWidth={1.75} className="h-7 w-7" /> : <Search strokeWidth={1.75} className="h-7 w-7" />}
          </div>
          <h3 className="text-base font-semibold">{tasks.length === 0 ? "No tasks yet" : "No tasks match your filters"}</h3>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            {tasks.length === 0
              ? "Create your first task to start planning your day and earning XP."
              : "Try adjusting or clearing the filters to see more tasks."}
          </p>
          <div className="mt-5 flex gap-2">
            {tasks.length > 0 && (
              <Button variant="outline" onClick={clearFilters}>Clear filters</Button>
            )}
            <Button onClick={openNew} className="gap-2">
              <Plus strokeWidth={2} className="h-4 w-4" /> New task
            </Button>
          </div>
        </Card>
      ) : view === "list" ? (
        <div className="space-y-2.5">
          {filtered.map((t) => (
            <TaskCard
              key={t.id}
              task={t}
              onToggle={() => handleToggle(t)}
              onEdit={() => openEdit(t.id)}
              onDuplicate={() => handleDuplicate(t)}
              onDelete={() => setDeleteId(t.id)}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => (
            <TaskCard
              key={t.id}
              task={t}
              grid
              onToggle={() => handleToggle(t)}
              onEdit={() => openEdit(t.id)}
              onDuplicate={() => handleDuplicate(t)}
              onDelete={() => setDeleteId(t.id)}
            />
          ))}
        </div>
      )}

      <TaskFormDialog open={open} onOpenChange={setOpen} taskId={editId} />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete task"
        description={taskPendingDelete ? `"${taskPendingDelete.title}" will be permanently removed. Earned XP for it will be revoked.` : ""}
        confirmLabel="Delete task"
        onConfirm={() => {
          if (deleteId) {
            const title = taskPendingDelete?.title;
            deleteTask(deleteId);
            toast({ title: "Task deleted", description: title ? `"${title}" was removed.` : undefined, type: "info" });
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};

interface TaskCardProps {
  task: Task;
  onToggle: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  grid?: boolean;
}

const TaskCard: React.FC<TaskCardProps> = ({ task: t, onToggle, onEdit, onDuplicate, onDelete, grid = false }) => {
  const isDone = t.status === "Completed";
  return (
    <Card
      className={cn(
        "group relative cursor-pointer overflow-hidden p-4 transition-all hover:border-primary/30",
        isDone && "border-success/25 bg-success/[0.04]"
      )}
      onClick={onEdit}
    >
      <div className={cn("flex gap-3", grid ? "h-full flex-col" : "flex-col sm:flex-row sm:items-start")}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          aria-label={isDone ? `Undo completion of ${t.title}` : `Mark ${t.title} complete`}
          className={cn(
            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all",
            isDone
              ? "border-success bg-success text-success-foreground"
              : "border-border text-transparent hover:border-primary hover:bg-primary/10 hover:text-primary"
          )}
        >
          {isDone ? <CheckCircle strokeWidth={2.5} className="h-4 w-4" /> : <Circle strokeWidth={2} className="h-4 w-4" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={cn("text-sm font-semibold leading-snug", isDone ? "text-muted-foreground line-through" : "text-foreground")}>
              {t.title}
            </h3>
            <Badge variant="outline" className={cn("text-[10px] font-medium", PRIORITY_STYLES[t.priority])}>
              <Flag strokeWidth={2} className="mr-1 h-2.5 w-2.5" />
              {t.priority}
            </Badge>
            <Badge variant="outline" className={cn("text-[10px] font-medium", STATUS_STYLES[t.status])}>
              {t.status}
            </Badge>
          </div>

          {t.description && (
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{t.description}</p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <CalendarIcon strokeWidth={2} className="h-3.5 w-3.5" />
              {dateLabel(t.date)}
            </span>
            {t.startTime && (
              <span className="inline-flex items-center gap-1">
                <Clock strokeWidth={2} className="h-3.5 w-3.5" />
                {formatTime(t.startTime)}{t.endTime ? ` – ${formatTime(t.endTime)}` : ""}
              </span>
            )}
            {t.estimatedDuration && (
              <span className="inline-flex items-center gap-1">
                {formatDuration(t.estimatedDuration)}
              </span>
            )}
            <span className="rounded-md bg-secondary/70 px-1.5 py-0.5 text-[10px] font-medium">{t.category}</span>
            {t.recurrence.frequency !== "none" && (
              <span className="inline-flex items-center gap-1 text-primary">
                <Repeat strokeWidth={2} className="h-3 w-3" />
                {t.recurrence.frequency}
              </span>
            )}
            {t.linkedGoalId && (
              <span className="inline-flex items-center gap-1 text-warning" title="Linked to a goal">
                <Target strokeWidth={2} className="h-3 w-3" />
                Goal
              </span>
            )}
            {t.reminder && t.reminderTime && (
              <span className="inline-flex items-center gap-1">
                <Bell strokeWidth={2} className="h-3 w-3" />
                {formatTime(t.reminderTime)}
              </span>
            )}
          </div>
        </div>

        <div className={cn("flex shrink-0 items-center gap-0.5", grid ? "mt-auto pt-2" : "self-end sm:self-center")}>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={`Edit ${t.title}`}
            title="Edit"
          >
            <Pencil strokeWidth={2} className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDuplicate(); }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={`Duplicate ${t.title}`}
            title="Duplicate"
          >
            <Copy strokeWidth={2} className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Delete ${t.title}`}
            title="Delete"
          >
            <Trash2 strokeWidth={2} className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </Card>
  );
};
