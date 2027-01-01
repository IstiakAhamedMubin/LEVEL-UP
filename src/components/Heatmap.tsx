import * as React from "react";
import { eachDayOfInterval, startOfWeek, endOfWeek, subDays, format } from "date-fns";
import type { FocusSession, HabitCompletion, Task } from "@/types";
import { toDateKey, cn } from "@/lib/utils";

interface HeatmapProps {
  tasks: Task[];
  habitCompletions: HabitCompletion[];
  focusSessions: FocusSession[];
  /** Number of past weeks to display (default 26). */
  weeks?: number;
  className?: string;
}

const LEVEL_CLASS: Record<number, string> = {
  0: "bg-secondary/70 border-border/40",
  1: "bg-primary/25 border-primary/20",
  2: "bg-primary/45 border-primary/30",
  3: "bg-primary/70 border-primary/40",
  4: "bg-primary border-primary/50",
};

function levelFor(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 5) return 3;
  return 4;
}

/**
 * Activity heatmap (like a contribution graph) built entirely from real data:
 * completed tasks, habit check-ins and focus sessions.
 */
export const Heatmap: React.FC<HeatmapProps> = ({ tasks, habitCompletions, focusSessions, weeks = 26, className }) => {
  const { weekColumns, monthLabels, counts, totalActive } = React.useMemo(() => {
    const counts = new Map<string, number>();
    const bump = (key: string, n = 1) => counts.set(key, (counts.get(key) ?? 0) + n);

    tasks.forEach((t) => {
      if (t.status !== "Completed" || !t.completedAt) return;
      const d = new Date(t.completedAt);
      if (isNaN(d.getTime())) return;
      bump(toDateKey(d));
    });
    habitCompletions.forEach((c) => bump(c.date));
    focusSessions.forEach((s) => {
      if (!s.completed || (s.completedMinutes || 0) <= 0) return;
      const d = new Date(s.endedAt ?? s.startedAt);
      if (isNaN(d.getTime())) return;
      bump(toDateKey(d));
    });

    // End at the end of the current week (Monday-start) so columns are full weeks.
    const now = new Date();
    const start = startOfWeek(subDays(now, (weeks - 1) * 7), { weekStartsOn: 1 });
    const end = endOfWeek(now, { weekStartsOn: 1 });
    const allDays = eachDayOfInterval({ start, end });

    const weekColumns: Date[][] = [];
    for (let i = 0; i < allDays.length; i += 7) {
      weekColumns.push(allDays.slice(i, i + 7));
    }

    // Month labels: mark the first column whose first day is the first week of a month.
    const monthLabels: Array<{ index: number; label: string }> = [];
    let lastMonth = -1;
    weekColumns.forEach((col, index) => {
      const firstDay = col[0];
      const month = firstDay.getMonth();
      if (month !== lastMonth && index <= weekColumns.length - 2) {
        // Avoid label overlapping the next month label.
        const prev = monthLabels[monthLabels.length - 1];
        if (!prev || index - prev.index >= 3) {
          monthLabels.push({ index, label: format(firstDay, "MMM") });
        }
        lastMonth = month;
      }
    });

    let totalActive = 0;
    counts.forEach((n) => {
      if (n > 0) totalActive++;
    });

    // Only count days within the displayed window for the "active days" total.
    const startKey = toDateKey(start);
    const endKey = toDateKey(end);
    let inWindowActive = 0;
    counts.forEach((n, key) => {
      if (n > 0 && key >= startKey && key <= endKey) inWindowActive++;
    });
    totalActive = inWindowActive;

    return { weekColumns, monthLabels, counts, totalActive };
  }, [tasks, habitCompletions, focusSessions, weeks]);

  const todayKey = toDateKey(new Date());

  return (
    <div className={cn("w-full", className)}>
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-full">
          {/* Month labels */}
          <div className="flex pl-8">
            {weekColumns.map((_, i) => {
              const label = monthLabels.find((m) => m.index === i);
              return (
                <div key={i} className="w-[15px] shrink-0 text-[10px] font-medium text-muted-foreground">
                  {label ? <span className="relative -left-0.5 whitespace-nowrap">{label.label}</span> : null}
                </div>
              );
            })}
          </div>

          <div className="mt-1 flex">
            {/* Weekday labels */}
            <div className="mr-2 flex w-6 shrink-0 flex-col gap-[3px] text-[9px] font-medium text-muted-foreground">
              <span className="h-[10px] leading-[10px] sm:h-3 sm:leading-[12px]">Mon</span>
              <span className="h-[10px] leading-[10px] opacity-0 sm:h-3 sm:leading-[12px]">Tue</span>
              <span className="h-[10px] leading-[10px] sm:h-3 sm:leading-[12px]">Wed</span>
              <span className="h-[10px] leading-[10px] opacity-0 sm:h-3 sm:leading-[12px]">Thu</span>
              <span className="h-[10px] leading-[10px] sm:h-3 sm:leading-[12px]">Fri</span>
              <span className="h-[10px] leading-[10px] opacity-0 sm:h-3 sm:leading-[12px]">Sat</span>
              <span className="h-[10px] leading-[10px] sm:h-3 sm:leading-[12px]">Sun</span>
            </div>

            {/* Cells */}
            <div className="flex gap-[3px]">
              {weekColumns.map((col, ci) => (
                <div key={ci} className="flex flex-col gap-[3px]">
                  {col.map((day) => {
                    const key = toDateKey(day);
                    const count = counts.get(key) ?? 0;
                    const future = key > todayKey;
                    return (
                      <div
                        key={key}
                        title={
                          future
                            ? format(day, "EEE, MMM d")
                            : `${format(day, "EEE, MMM d, yyyy")} — ${count} ${count === 1 ? "activity" : "activities"}`
                        }
                        className={cn(
                          "h-[10px] w-[10px] rounded-[3px] border transition-colors sm:h-3 sm:w-3",
                          future ? "border-transparent bg-transparent" : LEVEL_CLASS[levelFor(count)],
                          key === todayKey && "ring-2 ring-primary/50 ring-offset-1 ring-offset-card"
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground">{totalActive}</span> active {totalActive === 1 ? "day" : "days"} in the last {weeks} weeks
        </span>
        <span className="flex items-center gap-1.5">
          Less
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className={cn("h-3 w-3 rounded-[3px] border", LEVEL_CLASS[l])} />
          ))}
          More
        </span>
      </div>
    </div>
  );
};
