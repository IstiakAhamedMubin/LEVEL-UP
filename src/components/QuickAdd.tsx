import * as React from "react";
import { Plus } from "lucide-react";
import { useAppStore } from "@/stores/appStore";
import { toast } from "@/components/ui/toast";
import type { Priority, Category } from "@/types";
import { toDateKey, today, addDaysKey } from "@/lib/utils";

/** One-line capture: "Read chapter 4 tomorrow @18:30 !high" */
export function parseQuickTask(raw: string) {
  let title = ` ${raw} `;
  let priority: Priority = "Medium";
  let date = toDateKey(today());
  let startTime: string | undefined;
  let category: Category = "Personal";
  const TAGS: Record<string, Category> = { uni: "University", dsa: "DSA & Competitive Programming", dev: "Software Development", research: "Research", health: "Health & Fitness", read: "Reading" };
  title = title.replace(/\s#(uni|dsa|dev|research|health|read)(?=\s)/i, (_, tag: string) => {
    category = TAGS[tag.toLowerCase()];
    return "";
  });
  title = title.replace(/\s!(high|medium|low)(?=\s)/i, (_, p: string) => {
    priority = (p[0].toUpperCase() + p.slice(1).toLowerCase()) as Priority;
    return "";
  });
  title = title.replace(/\s@([01]?\d|2[0-3]):([0-5]\d)(?=\s)/, (_, h: string, m: string) => {
    startTime = `${h.padStart(2, "0")}:${m}`;
    return "";
  });
  title = title.replace(/\s(today|tomorrow)\s*$/i, (_, d: string) => {
    if (d.toLowerCase() === "tomorrow") date = addDaysKey(date, 1);
    return "";
  });
  return { title: title.trim(), priority, date, startTime, category };
}

export function QuickAdd() {
  const addTask = useAppStore((s) => s.addTask);
  const [value, setValue] = React.useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickTask(value);
    if (!parsed.title) return;
    addTask({ ...parsed, description: "", status: "Pending", recurrence: { frequency: "none", interval: 1 } });
    toast({ title: "Task added", description: parsed.title, type: "success" });
    setValue("");
  };

  return (
    <form onSubmit={submit} className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 focus-within:border-primary">
      <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
      <input value={value} onChange={(e) => setValue(e.target.value)} aria-label="Quick add task" placeholder="Add a task… try “tomorrow”, #dsa, !high" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none" />
      <button type="submit" disabled={!value.trim()} className="text-sm font-semibold text-primary disabled:opacity-40">Add</button>
    </form>
  );
}
