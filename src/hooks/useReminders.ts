import { useEffect } from "react";
import { useAppStore, taskOccursOn } from "@/stores/appStore";
import { toDateKey, timeToMinutes } from "@/lib/utils";

const FIRED_KEY = "levelup_fired_reminders";

function loadFired(todayKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? (parsed as string[]) : [];
    // Only keep reminders fired today to prevent unbounded growth.
    return new Set(list.filter((k) => typeof k === "string" && k.includes(todayKey)));
  } catch {
    return new Set();
  }
}

function saveFired(set: Set<string>) {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify([...set]));
  } catch {
    // ignore storage failures
  }
}

function browserNotify(title: string, body: string) {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(title, { body, icon: "/favicon.svg", tag: `levelup-${title}-${body}`.slice(0, 60) });
    }
  } catch {
    // Notifications can fail in some environments — in-app notifications still work.
  }
}

/**
 * Checks due task/deadline reminders once per minute while the app is open and
 * creates real in-app notifications (plus a browser notification if enabled).
 */
export function useReminders() {
  useEffect(() => {
    const run = () => {
      const state = useAppStore.getState();
      const { tasks, settings, addNotification, notifications } = state;
      const now = new Date();
      const todayKey = toDateKey(now);
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const fired = loadFired(todayKey);
      let changed = false;

      const existingKeys = new Set(notifications.map((n) => `${n.title}|${n.body}`));

      const notify = (title: string, body: string, type: "task" | "deadline", link: string) => {
        if (existingKeys.has(`${title}|${body}`)) return;
        existingKeys.add(`${title}|${body}`);
        addNotification({ title, body, type, read: false, link, dismissible: true });
        if (settings.browserNotifications) browserNotify(title, body);
      };

      // Task reminders — fire once per task/day within 10 minutes of the reminder time.
      if (settings.taskReminders) {
        tasks.forEach((t) => {
          if (!t.reminder || !t.reminderTime) return;
          if (t.status === "Completed" || t.status === "Missed") return;
          if (!taskOccursOn(t, now)) return;
          const remMin = timeToMinutes(t.reminderTime);
          if (nowMinutes < remMin || nowMinutes - remMin > 10) return;
          const key = `task:${t.id}:${todayKey}`;
          if (fired.has(key)) return;
          fired.add(key);
          changed = true;
          const when = t.startTime ? `starts at ${t.startTime}` : "is on your list for today";
          notify("Task reminder", `"${t.title}" ${when}.`, "task", `/tasks?edit=${t.id}`);
        });
      }

      // Deadline reminders — once per day, from 8 AM onward (or immediately if already overdue).
      if (settings.deadlineReminders && now.getHours() >= 8) {
        tasks.forEach((t) => {
          if (!t.deadline) return;
          if (t.status === "Completed") return;
          if (t.deadline > todayKey) return;
          const key = `deadline:${t.id}:${todayKey}`;
          if (fired.has(key)) return;
          fired.add(key);
          changed = true;
          const overdue = t.deadline < todayKey;
          notify(
            overdue ? "Deadline passed" : "Deadline today",
            overdue ? `"${t.title}" is overdue. Reschedule or complete it.` : `"${t.title}" is due today.`,
            "deadline",
            t.linkedGoalId ? `/tasks?edit=${t.id}` : `/tasks?edit=${t.id}`
          );
        });
      }

      if (changed) saveFired(fired);
    };

    run();
    const id = window.setInterval(run, 30_000);
    return () => window.clearInterval(id);
  }, []);
}
