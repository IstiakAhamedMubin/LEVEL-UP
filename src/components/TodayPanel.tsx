import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuickAdd } from "@/components/QuickAdd";
import { toast } from "@/components/ui/toast";
import { useAppStore, taskOccursOn } from "@/stores/appStore";
import { useFocusTimer } from "@/stores/focusStore";
import { getGreeting, PRIORITY_CONFIG } from "@/types";
import { toDateKey, today, addDaysKey, formatDateKey, formatTime } from "@/lib/utils";

const RANK = { High: 0, Medium: 1, Low: 2 };

export function TodayPanel({ quote }: { quote: string }) {
  const { tasks, completeTask } = useAppStore();
  const navigate = useNavigate();
  const todayKey = toDateKey(today());

  // Overdue first, then scheduled time, then priority.
  const open = tasks
    .filter((t) => t.status !== "Completed" && (taskOccursOn(t, today()) || (t.date < todayKey && t.recurrence.frequency === "none")))
    .sort((a, b) =>
      Number(a.date >= todayKey) - Number(b.date >= todayKey) ||
      (a.startTime ?? "99").localeCompare(b.startTime ?? "99") ||
      RANK[a.priority] - RANK[b.priority]
    );
  const next = open[0];

  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDaysKey(todayKey, i - 6);
    return { key, count: tasks.filter((t) => t.status === "Completed" && t.completedAt && toDateKey(new Date(t.completedAt)) === key).length };
  });
  const max = Math.max(1, ...week.map((d) => d.count));

  return (
    <section className="grid gap-6 rounded-2xl border border-border bg-card p-5 md:p-7 lg:grid-cols-[1fr_260px]">
      <div className="min-w-0 space-y-5">
        <div>
          <h1 className="page-heading">{getGreeting()}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{formatDateKey(todayKey, "EEEE, MMMM d")}. {quote}</p>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={next?.id ?? "clear"} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="flex flex-wrap items-center gap-3 border-l-2 border-primary pl-4">
            <div className="min-w-0 flex-1 basis-48">
              <p className="text-xs text-muted-foreground">{next ? (next.date < todayKey && next.recurrence.frequency === "none" ? "Overdue" : "Next up") : "Nothing waiting"}</p>
              <p className="truncate text-xl font-semibold">{next?.title ?? "You’re clear for today"}</p>
              {next && <p className="text-xs text-muted-foreground">{next.priority} priority{next.startTime ? `, ${formatTime(next.startTime)}` : ""}. {open.length} open.</p>}
            </div>
            {next && (
              <div className="flex gap-2">
                <Button variant="outline" className="gap-2" onClick={() => { completeTask(next.id); toast({ title: `+${PRIORITY_CONFIG[next.priority].xp} XP`, description: next.title, type: "success" }); }}>
                  <Check className="h-4 w-4" /> Done
                </Button>
                <Button className="gap-2" onClick={() => { if (useFocusTimer.getState().state === "idle") useFocusTimer.setState({ linkedTaskId: next.id }); navigate("/focus"); }}>
                  <Play className="h-4 w-4" /> Focus
                </Button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <QuickAdd />
      </div>
      <div className="flex flex-col">
        <p className="text-sm font-medium">Tasks finished, last 7 days</p>
        <div className="mt-3 flex min-h-28 flex-1 items-end gap-2">
          {week.map((d) => (
            <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${d.count} on ${formatDateKey(d.key, "MMM d")}`}>
              <span className="text-[11px] tabular-nums text-muted-foreground">{d.count}</span>
              <motion.div initial={{ height: 0 }} animate={{ height: `${(d.count / max) * 60}%` }} className={`min-h-1 w-full rounded-md ${d.key === todayKey ? "bg-primary" : "bg-primary/30"}`} />
              <span className="text-[11px] text-muted-foreground">{formatDateKey(d.key, "EEEEE")}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
