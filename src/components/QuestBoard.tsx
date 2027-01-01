import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useAppStore } from "@/stores/appStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { toDateKey, today, formatDuration } from "@/lib/utils";

const onDay = (iso: string | undefined, key: string) => !!iso && toDateKey(new Date(iso)) === key;

/** Daily quests and per-category skill levels, all derived from real activity. */
export function QuestBoard() {
  const { tasks, habits, habitCompletions, focusSessions, xpTransactions, settings, awardXP } = useAppStore();
  const key = toDateKey(today());
  const done = tasks.filter((t) => t.status === "Completed" && onDay(t.completedAt, key));
  const focus = focusSessions.filter((s) => s.completed && onDay(s.endedAt, key)).reduce((n, s) => n + s.completedMinutes, 0);
  const due = habits.filter((h) => h.startDate <= key && (!h.targetDays.length || h.targetDays.includes(today().getDay())));
  const checked = due.filter((h) => habitCompletions.some((c) => c.habitId === h.id && c.date === key)).length;
  const focusGoal = Math.max(1, Math.min(50, settings.dailyFocusTarget));

  const quests = [
    { id: "priority", title: "Finish a high-priority task", now: done.filter((t) => t.priority === "High").length, goal: 1, xp: 20 },
    { id: "focus", title: `Focus for ${focusGoal} minutes`, now: focus, goal: focusGoal, xp: 25 },
    due.length
      ? { id: "routine", title: "Check off today’s habits", now: checked, goal: due.length, xp: 20 }
      : { id: "routine", title: "Finish 3 tasks", now: done.length, goal: 3, xp: 20 },
  ];

  const skills = Object.values(
    tasks.reduce<Record<string, { name: string; xp: number; minutes: number }>>((acc, t) => {
      const s = (acc[t.category] ??= { name: t.category, xp: 0, minutes: 0 });
      s.xp += xpTransactions.filter((x) => x.taskId === t.id).reduce((n, x) => n + x.amount, 0);
      s.minutes += focusSessions.filter((f) => f.completed && f.taskId === t.id).reduce((n, f) => n + f.completedMinutes, 0);
      return acc;
    }, {})
  ).filter((s) => s.xp || s.minutes).sort((a, b) => b.xp - a.xp).slice(0, 5);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Today’s quests</h2>
        <ul className="mt-3 divide-y divide-border">
          {quests.map((q) => {
            const reason = `quest:${q.id}:${key}`;
            const claimed = xpTransactions.some((x) => x.reason === reason);
            const ready = q.now >= q.goal;
            return (
              <li key={q.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{q.title}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <motion.div className="h-full bg-primary" initial={{ width: 0 }} animate={{ width: `${claimed ? 100 : Math.min(100, (q.now / q.goal) * 100)}%` }} />
                  </div>
                </div>
                {claimed ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-success"><Check className="h-4 w-4" /> Claimed</span>
                ) : ready ? (
                  <Button size="sm" onClick={() => { awardXP(q.xp, reason); toast({ title: `+${q.xp} XP`, description: q.title, type: "success" }); }}>Claim {q.xp} XP</Button>
                ) : (
                  <span className="text-xs tabular-nums text-muted-foreground">{Math.min(q.now, q.goal)}/{q.goal}</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Your skills</h2>
        {!skills.length && <p className="mt-3 text-sm text-muted-foreground">Finish a task to start your first skill. Tag it in quick add, for example #dsa.</p>}
        <ul className="mt-3 space-y-3">
          {skills.map((s) => {
            const level = Math.floor(Math.sqrt(s.xp / 50)) + 1;
            const from = 50 * (level - 1) ** 2;
            const to = 50 * level ** 2;
            return (
              <li key={s.name}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{s.name}</span>
                  <span className="shrink-0 text-muted-foreground">Level {level}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <motion.div className="h-full bg-primary" initial={{ width: 0 }} animate={{ width: `${((s.xp - from) / (to - from)) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{to - s.xp} XP to next level{s.minutes ? `, ${formatDuration(s.minutes)} focused` : ""}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
