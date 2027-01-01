import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { useAppStore } from "@/stores/appStore";
import { toast } from "@/components/ui/toast";
import { DEFAULT_CATEGORIES } from "@/types";
import type { Category, RecurrenceFrequency, Task } from "@/types";
import { toDateKey, today, formatDateKey, cn } from "@/lib/utils";

const WEEKDAYS = [
  { value: 1, label: "M" },
  { value: 2, label: "T" },
  { value: 3, label: "W" },
  { value: 4, label: "T" },
  { value: 5, label: "F" },
  { value: 6, label: "S" },
  { value: 0, label: "S" },
];

const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  description: z.string().max(1000, "Description is too long").optional(),
  date: z.string().min(1, "Date is required"),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  estimatedDuration: z.string().optional(),
  category: z.string().min(1),
  priority: z.enum(["High", "Medium", "Low"]),
  status: z.enum(["Pending", "In Progress", "Completed", "Missed"]),
  notes: z.string().max(2000, "Notes are too long").optional(),
  deadline: z.string().optional(),
  recurrence: z.object({
    frequency: z.enum(["none", "daily", "weekly", "monthly"]),
    interval: z.string().optional(),
    weekdays: z.array(z.number()).optional(),
    endDate: z.string().optional(),
  }),
  linkedGoalId: z.string().optional(),
  reminder: z.boolean(),
  reminderTime: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskSchema>;

const EMPTY_VALUES: TaskFormValues = {
  title: "",
  description: "",
  date: "",
  startTime: "",
  endTime: "",
  estimatedDuration: "",
  category: "Personal",
  priority: "Medium",
  status: "Pending",
  notes: "",
  deadline: "",
  recurrence: { frequency: "none", interval: "1", weekdays: [], endDate: "" },
  linkedGoalId: "",
  reminder: false,
  reminderTime: "",
};

function taskToValues(task: Task): TaskFormValues {
  return {
    title: task.title,
    description: task.description ?? "",
    date: task.date,
    startTime: task.startTime ?? "",
    endTime: task.endTime ?? "",
    estimatedDuration: task.estimatedDuration ? String(task.estimatedDuration) : "",
    category: task.category,
    priority: task.priority,
    status: task.status,
    notes: task.notes ?? "",
    deadline: task.deadline ?? "",
    recurrence: {
      frequency: task.recurrence?.frequency ?? "none",
      interval: String(task.recurrence?.interval ?? 1),
      weekdays: task.recurrence?.weekdays ?? [],
      endDate: task.recurrence?.endDate ?? "",
    },
    linkedGoalId: task.linkedGoalId ?? "",
    reminder: !!task.reminder,
    reminderTime: task.reminderTime ?? "",
  };
}

export interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided the dialog edits this task; otherwise it creates a new one. */
  taskId?: string | null;
  defaultDate?: string;
  defaultStartTime?: string;
  defaultEndTime?: string;
  onSaved?: (taskId: string) => void;
}

export const TaskFormDialog: React.FC<TaskFormDialogProps> = ({
  open,
  onOpenChange,
  taskId,
  defaultDate,
  defaultStartTime,
  defaultEndTime,
  onSaved,
}) => {
  const { tasks, goals, addTask, updateTask, completeTask, undoCompleteTask, deleteTask } = useAppStore();
  const task = taskId ? tasks.find((t) => t.id === taskId) ?? null : null;
  const isEdit = !!task;
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema) as any,
    defaultValues: EMPTY_VALUES,
  });

  const { register, handleSubmit, reset, watch, setValue, setError, formState } = form;
  const recurrenceFrequency = watch("recurrence.frequency") as RecurrenceFrequency;
  const recurrenceWeekdays = watch("recurrence.weekdays") ?? [];
  const reminder = watch("reminder");

  // Reset the form whenever the dialog opens (or the edited task changes).
  React.useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (task) {
      reset(taskToValues(task));
    } else {
      reset({
        ...EMPTY_VALUES,
        date: defaultDate || toDateKey(today()),
        startTime: defaultStartTime ?? "",
        endTime: defaultEndTime ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, taskId, defaultDate, defaultStartTime, defaultEndTime]);

  const onSubmit = (values: TaskFormValues) => {
    if (values.startTime && values.endTime && values.endTime <= values.startTime) {
      setError("endTime", { message: "End time must be after start time" });
      return;
    }
    if (values.estimatedDuration) {
      const n = Number(values.estimatedDuration);
      if (!Number.isFinite(n) || n <= 0) {
        setError("estimatedDuration", { message: "Enter a positive number of minutes" });
        return;
      }
    }

    const weekdays = values.recurrence.weekdays ?? [];
    const frequency = values.recurrence.frequency;
    const interval = Math.max(1, parseInt(values.recurrence.interval || "1", 10) || 1);

    const input = {
      title: values.title.trim(),
      description: values.description?.trim() ?? "",
      date: values.date,
      startTime: values.startTime || undefined,
      endTime: values.endTime || undefined,
      estimatedDuration: values.estimatedDuration ? Number(values.estimatedDuration) : undefined,
      category: values.category as Category,
      priority: values.priority,
      status: values.status,
      notes: values.notes?.trim() || undefined,
      deadline: values.deadline || undefined,
      recurrence: {
        frequency,
        interval,
        weekdays: frequency === "weekly" ? weekdays : undefined,
        endDate: frequency !== "none" && values.recurrence.endDate ? values.recurrence.endDate : undefined,
      },
      linkedGoalId: values.linkedGoalId || undefined,
      reminder: values.reminder && !!values.reminderTime,
      reminderTime: values.reminder ? values.reminderTime || undefined : undefined,
    };

    if (task) {
      const targetStatus = values.status;
      const keepStatus = targetStatus === "Completed" || task.status === "Completed" ? task.status : targetStatus;
      updateTask(task.id, { ...input, status: keepStatus });
      if (targetStatus === "Completed" && task.status !== "Completed") {
        completeTask(task.id);
      } else if (targetStatus !== "Completed" && task.status === "Completed") {
        undoCompleteTask(task.id);
        if (targetStatus !== "Pending") updateTask(task.id, { status: targetStatus });
      }
      toast({ title: "Task updated", description: `"${input.title}" has been saved.`, type: "success" });
      onSaved?.(task.id);
    } else {
      const created = addTask({ ...input, status: values.status === "Completed" ? "Pending" : values.status });
      if (values.status === "Completed") completeTask(created.id);
      toast({
        title: "Task created",
        description: `"${created.title}" scheduled for ${formatDateKey(created.date, "MMM d")}.`,
        type: "success",
      });
      onSaved?.(created.id);
    }
    onOpenChange(false);
  };

  const handleDelete = () => {
    if (!task) return;
    deleteTask(task.id);
    toast({ title: "Task deleted", description: `"${task.title}" was removed.`, type: "info" });
    setConfirmDelete(false);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit task" : "New task"}
      description={isEdit ? "Update details, schedule or recurrence." : "Capture what needs to get done."}
      size="xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="task-title" className="field-label">Title</label>
          <Input id="task-title" {...register("title")} placeholder="e.g. Solve 3 dynamic programming problems" autoFocus />
          {formState.errors.title && <p className="text-xs text-destructive">{formState.errors.title.message}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="task-description" className="field-label">Description</label>
          <Textarea id="task-description" rows={2} {...register("description")} placeholder="Add context, links or acceptance criteria…" className="min-h-[64px]" />
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label htmlFor="task-date" className="field-label">Date</label>
            <Input id="task-date" type="date" {...register("date")} />
            {formState.errors.date && <p className="text-xs text-destructive">{formState.errors.date.message}</p>}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="task-start" className="field-label">Start</label>
            <Input id="task-start" type="time" {...register("startTime")} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="task-end" className="field-label">End</label>
            <Input id="task-end" type="time" {...register("endTime")} />
            {formState.errors.endTime && <p className="text-xs text-destructive">{formState.errors.endTime.message}</p>}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="task-duration" className="field-label">Duration (min)</label>
            <Input id="task-duration" type="number" min={1} {...register("estimatedDuration")} placeholder="60" />
            {formState.errors.estimatedDuration && <p className="text-xs text-destructive">{formState.errors.estimatedDuration.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label htmlFor="task-category" className="field-label">Category</label>
            <select id="task-category" {...register("category")} className="field-input">
              {DEFAULT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="task-priority" className="field-label">Priority</label>
            <select id="task-priority" {...register("priority")} className="field-input">
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="task-status" className="field-label">Status</label>
            <select id="task-status" {...register("status")} className="field-input">
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Missed">Missed</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="task-deadline" className="field-label">Deadline</label>
            <Input id="task-deadline" type="date" {...register("deadline")} />
          </div>
        </div>

        {/* Recurrence */}
        <div className="rounded-xl border border-border/70 bg-secondary/30 p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <label htmlFor="task-recurrence" className="field-label">Repeats</label>
              <select id="task-recurrence" {...register("recurrence.frequency")} className="field-input">
                <option value="none">Never</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            {recurrenceFrequency !== "none" && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="task-interval" className="field-label">Every</label>
                  <Input id="task-interval" type="number" min={1} max={99} {...register("recurrence.interval")} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label htmlFor="task-recurrence-end" className="field-label">Until (optional)</label>
                  <Input id="task-recurrence-end" type="date" {...register("recurrence.endDate")} />
                </div>
              </>
            )}
          </div>
          {recurrenceFrequency === "weekly" && (
            <div className="space-y-1.5">
              <span className="field-label">Repeat on</span>
              <div className="flex gap-1.5">
                {WEEKDAYS.map((d) => {
                  const active = recurrenceWeekdays.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = active ? recurrenceWeekdays.filter((x) => x !== d.value) : [...recurrenceWeekdays, d.value];
                        setValue("recurrence.weekdays", next, { shouldDirty: true });
                      }}
                      className={cn(
                        "h-9 w-9 rounded-lg border text-xs font-semibold transition-all",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                          : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
              {recurrenceWeekdays.length === 0 && (
                <p className="text-[11px] text-muted-foreground">No days selected — repeats on the task date's weekday.</p>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="task-goal" className="field-label">Linked goal</label>
            <select id="task-goal" {...register("linkedGoalId")} className="field-input">
              <option value="">None</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <span className="field-label">Reminder</span>
            <div className="flex items-center gap-3">
              <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-3 text-sm">
                <input type="checkbox" {...register("reminder")} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                Remind me
              </label>
              {reminder && (
                <Input type="time" {...register("reminderTime")} className="w-32" aria-label="Reminder time" />
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="task-notes" className="field-label">Notes</label>
          <Textarea id="task-notes" rows={2} {...register("notes")} placeholder="Extra notes…" className="min-h-[64px]" />
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {isEdit && !confirmDelete && (
              <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 strokeWidth={2} className="h-4 w-4" /> Delete task
              </Button>
            )}
            {isEdit && confirmDelete && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-destructive font-medium">Delete this task?</span>
                <Button type="button" size="sm" variant="destructive" onClick={handleDelete}>Yes, delete</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">
              <Save strokeWidth={2} className="h-4 w-4" />
              {isEdit ? "Save changes" : "Create task"}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
};
