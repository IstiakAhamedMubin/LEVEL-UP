import { create } from "zustand";
import type {
  Task,
  TaskInput,
  Goal,
  Habit,
  HabitCompletion,
  FocusSession,
  Notification,
  Note,
  DailyReflection,
  UserSettings,
  UserProfile,
  XPTransaction,
  UserAchievement,
  StorageData,
} from "@/types";
import {
  loadData,
  saveData,
  clearAllData,
  exportData,
  importData,
  getDemoSeedData,
  emptyData,
} from "@/lib/storage";
import {
  STORAGE_KEY,
  getLevelFromXP,
  PRIORITY_CONFIG,
  DEFAULT_SETTINGS,
} from "@/types";
import {
  generateId,
  toDateKey,
  today,
  subDays,
  parseDateKey,
} from "@/lib/utils";
import type { TaskStatus } from "@/types";

/**
 * Returns true if a task occurs on the given calendar day, taking its recurrence
 * rule into account. All date math is done in local time on calendar dates.
 */
export function taskOccursOn(task: Task, target: Date): boolean {
  const targetKey = toDateKey(target);
  const start = parseDateKey(task.anchorDate ?? task.date);
  if (!start) return task.date === targetKey;
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  if (task.date === targetKey) return true;
  if (targetKey < task.date) return false;

  const rec = task.recurrence;
  if (!rec || rec.frequency === "none") return false;
  if (targetDay < startDay) return false;

  if (rec.endDate) {
    const end = parseDateKey(rec.endDate);
    if (end) {
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      if (targetDay > endDay) return false;
    }
  }

  const interval = Math.max(1, rec.interval || 1);
  const diffDays = Math.round((targetDay.getTime() - startDay.getTime()) / 86_400_000);

  switch (rec.frequency) {
    case "daily":
      return diffDays % interval === 0;
    case "weekly": {
      const weekdays = rec.weekdays && rec.weekdays.length > 0 ? rec.weekdays : [startDay.getDay()];
      if (!weekdays.includes(targetDay.getDay())) return false;
      return Math.floor(diffDays / 7) % interval === 0;
    }
    case "monthly": {
      const monthDiff =
        (targetDay.getFullYear() - startDay.getFullYear()) * 12 + (targetDay.getMonth() - startDay.getMonth());
      if (monthDiff < 0 || monthDiff % interval !== 0) return false;
      return targetDay.getDate() === startDay.getDate();
    }
    default:
      return false;
  }
}

interface AppState {
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  habitCompletions: HabitCompletion[];
  focusSessions: FocusSession[];
  achievements: UserAchievement[];
  xpTransactions: XPTransaction[];
  notifications: Notification[];
  notes: Note[];
  reflections: DailyReflection[];
  settings: UserSettings;
  profile: UserProfile;

  loading: boolean;
  seeded: boolean;

  totalXP: number;
  levelInfo: { level: number; title: string; xpForCurrent: number; xpForNext: number; progress: number };
  streak: { current: number; longest: number };

  init: () => Promise<void>;
  seedDemoData: () => void;
  resetData: () => void;
  exportBackup: () => string;
  importBackup: (json: string) => void;

  updateProfile: (updates: Partial<UserProfile>) => void;
  updateSettings: (updates: Partial<UserSettings>) => void;

  addTask: (input: TaskInput) => Task;
  updateTask: (id: string, input: Partial<TaskInput>) => void;
  deleteTask: (id: string) => void;
  duplicateTask: (id: string) => void;
  completeTask: (id: string, completedAt?: string) => void;
  undoCompleteTask: (id: string) => void;
  rescheduleTask: (id: string, date: string) => void;
  getTasksForDate: (date: string) => Task[];

  addGoal: (input: Omit<Goal, "id" | "createdAt" | "updatedAt">) => Goal;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  updateGoalProgress: (id: string, progress: number) => void;
  toggleGoalMilestone: (goalId: string, milestoneId: string) => void;

  addHabit: (input: Omit<Habit, "id" | "createdAt">) => Habit;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabit: (habitId: string, date: string) => void;

  startFocusSession: (taskId?: string, plannedMinutes?: number) => string;
  endFocusSession: (sessionId: string, actualMinutes?: number) => void;
  deleteFocusSession: (id: string) => void;

  awardXP: (amount: number, reason: string, taskId?: string) => void;
  checkAchievements: () => void;

  addNotification: (notification: Omit<Notification, "id" | "createdAt">) => void;
  markNotificationRead: (id: string) => void;
  deleteNotification: (id: string) => void;
  clearNotifications: () => void;

  addNote: (input: Omit<Note, "id" | "createdAt" | "updatedAt">) => Note;
  updateNote: (id: string, updates: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  togglePinNote: (id: string) => void;

  upsertReflection: (input: Partial<DailyReflection> & { date: string }) => DailyReflection;
  getReflectionForDate: (date: string) => DailyReflection | undefined;

  recompute: () => void;
  persistSave: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  tasks: [],
  goals: [],
  habits: [],
  habitCompletions: [],
  focusSessions: [],
  achievements: [],
  xpTransactions: [],
  notifications: [],
  notes: [],
  reflections: [],
  settings: { ...DEFAULT_SETTINGS },
  profile: { id: "", name: "", bio: "", createdAt: "" },

  loading: true,
  seeded: false,

  totalXP: 0,
  levelInfo: { level: 1, title: "Beginner", xpForCurrent: 0, xpForNext: 100, progress: 0 },
  streak: { current: 0, longest: 0 },

  init: async () => {
    set({ loading: true });
    try {
      const hasData = localStorage.getItem(STORAGE_KEY) !== null;
      if (!hasData) {
        // First run starts clean — no placeholder/sample content.
        // Users can optionally load sample data from Settings → Data management.
        const fresh = emptyData();
        fresh.notifications = [
          {
            id: generateId(),
            title: "Welcome to LEVEL UP",
            body: "You're all set. Create your first task or habit to start building momentum.",
            type: "system",
            read: false,
            link: "/tasks?new=1",
            createdAt: new Date().toISOString(),
            dismissible: true,
          },
        ];
        saveData(fresh, { silent: true });
        set({ seeded: false });
      }
      const data = loadData();
      set({
        ...data,
        loading: false,
        totalXP: data.xpTransactions.reduce((sum, t) => sum + t.amount, 0),
      });
      get().recompute();
      get().checkAchievements();
    } catch (error) {
      console.error("Failed to initialize app store", error);
      set({ loading: false });
    }
  },

  seedDemoData: () => {
    const seed = getDemoSeedData();
    const data: StorageData = {
      version: 1,
      tasks: seed.tasks ?? [],
      goals: seed.goals ?? [],
      habits: seed.habits ?? [],
      habitCompletions: seed.habitCompletions ?? [],
      focusSessions: seed.focusSessions ?? [],
      achievements: seed.achievements ?? [],
      xpTransactions: seed.xpTransactions ?? [],
      notifications: seed.notifications ?? [],
      notes: seed.notes ?? [],
      reflections: seed.reflections ?? [],
      settings: (seed.settings as any) ?? DEFAULT_SETTINGS,
      profile: (seed.profile as any) ?? {
        id: generateId(),
        name: "User",
        bio: "Level up your productivity",
        createdAt: new Date().toISOString(),
      },
    };
    saveData(data);
    set({ ...data, seeded: true, totalXP: data.xpTransactions.reduce((sum, t) => sum + t.amount, 0) });
    get().recompute();
    get().checkAchievements();
  },

  resetData: () => {
    clearAllData();
    const data = loadData();
    set({ ...data, totalXP: data.xpTransactions.reduce((sum, t) => sum + t.amount, 0), seeded: false });
    get().recompute();
  },

  exportBackup: () => exportData(),

  importBackup: (json: string) => {
    const data = importData(json);
    set({ ...data, totalXP: data.xpTransactions.reduce((sum, t) => sum + t.amount, 0) });
    get().recompute();
    get().checkAchievements();
  },

  updateProfile: (updates) => {
    const { profile } = get();
    const next = { ...profile, ...updates };
    set({ profile: next });
    get().persistSave();
  },

  updateSettings: (updates) => {
    const { settings } = get();
    const next = { ...settings, ...updates };
    set({ settings: next });
    get().persistSave();
  },

  addTask: (input) => {
    const now = new Date().toISOString();
    const task: Task = {
      id: generateId(),
      title: input.title,
      description: input.description,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      estimatedDuration: input.estimatedDuration,
      category: input.category,
      priority: input.priority,
      status: input.status,
      notes: input.notes,
      deadline: input.deadline,
      recurrence: input.recurrence,
      linkedGoalId: input.linkedGoalId,
      reminder: input.reminder,
      reminderTime: input.reminderTime,
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ tasks: [task, ...state.tasks] }));
    get().persistSave();
    return task;
  },

  updateTask: (id, updates) => {
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === id ? { ...t, ...updates, anchorDate: updates.date && updates.date !== t.date ? undefined : t.anchorDate, updatedAt: new Date().toISOString() } : t
      ),
    }));
    get().persistSave();
  },

  deleteTask: (id) => {
    set((state) => ({
      tasks: state.tasks.filter((t) => t.id !== id),
      xpTransactions: state.xpTransactions.filter((x) => x.taskId !== id),
    }));
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  duplicateTask: (id) => {
    const task = get().tasks.find((t) => t.id === id);
    if (!task) return;
    const copy: TaskInput = {
      title: `${task.title} (Copy)`,
      description: task.description,
      date: task.date,
      startTime: task.startTime,
      endTime: task.endTime,
      estimatedDuration: task.estimatedDuration,
      category: task.category,
      priority: task.priority,
      status: "Pending",
      notes: task.notes,
      deadline: task.deadline,
      recurrence: task.recurrence,
      linkedGoalId: task.linkedGoalId,
      reminder: task.reminder,
      reminderTime: task.reminderTime,
    };
    const next = get().addTask(copy);
    get().addNotification({
      title: "Task duplicated",
      body: `"${next.title}" has been added to your list.`,
      type: "system",
      read: false,
      link: "/tasks",
      dismissible: true,
    });
  },

  completeTask: (id, completedAt) => {
    const date = completedAt ? new Date(completedAt).toISOString() : new Date().toISOString();
    const dateKey = toDateKey(new Date(date));

    // Repeating task: log this occurrence as its own completed task, then advance the series.
    const series = get().tasks.find((t) => t.id === id);
    if (series && series.recurrence.frequency !== "none") {
      const occurrence = taskOccursOn(series, today()) ? toDateKey(today()) : series.date;
      const cursor = parseDateKey(occurrence)!;
      for (let i = 0; i < 800; i++) {
        cursor.setDate(cursor.getDate() + 1);
        if (!taskOccursOn(series, cursor)) continue;
        const done: Task = { ...series, id: generateId(), date: occurrence, anchorDate: undefined,
          recurrence: { frequency: "none", interval: 1 }, status: "Pending", createdAt: date };
        const next: Task = { ...series, date: toDateKey(cursor), anchorDate: series.anchorDate ?? series.date, status: "Pending", updatedAt: date };
        set((state) => ({ tasks: [done, ...state.tasks.map((t) => (t.id === id ? next : t))] }));
        get().completeTask(done.id, date);
        return;
      }
    }
    set((state) => {
      const task = state.tasks.find((t) => t.id === id);
      if (!task) return state;
      const alreadyAwarded = state.xpTransactions.some(
        (x) => x.taskId === id && x.reason === `task:complete:${id}:${dateKey}`
      );
      const nextTasks = state.tasks.map((t) =>
        t.id === id
          ? { ...t, status: "Completed" as TaskStatus, completedAt: date, updatedAt: date }
          : t
      );
      const nextXP = alreadyAwarded
        ? state.xpTransactions
        : [
            ...state.xpTransactions,
            {
              id: generateId(),
              amount: PRIORITY_CONFIG[task.priority].xp,
              reason: `task:complete:${id}:${dateKey}`,
              taskId: id,
              createdAt: date,
            },
          ];
      return { tasks: nextTasks, xpTransactions: nextXP };
    });
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  undoCompleteTask: (id) => {
    set((state) => {
      const task = state.tasks.find((t) => t.id === id);
      if (!task || task.status !== "Completed") return state;
      const dateKey = task.completedAt ? toDateKey(new Date(task.completedAt)) : toDateKey(today());
      const nextTasks = state.tasks.map((t) =>
        t.id === id
          ? { ...t, status: "Pending" as TaskStatus, completedAt: undefined, updatedAt: new Date().toISOString() }
          : t
      );
      const nextXP = state.xpTransactions.filter(
        (x) => !(x.taskId === id && x.reason === `task:complete:${id}:${dateKey}`)
      );
      return { tasks: nextTasks, xpTransactions: nextXP };
    });
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  rescheduleTask: (id, date) => {
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === id ? { ...t, date, anchorDate: undefined, updatedAt: new Date().toISOString() } : t
      ),
    }));
    get().persistSave();
  },

  getTasksForDate: (date) => {
    const { tasks } = get();
    const target = parseDateKey(date);
    if (!target) return [];
    return tasks.filter((t) => taskOccursOn(t, target));
  },

  addGoal: (input) => {
    const now = new Date().toISOString();
    const goal: Goal = {
      id: generateId(),
      ...input,
      milestones: input.milestones.map((m) => ({ ...m, id: m.id || generateId() })),
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ goals: [goal, ...state.goals] }));
    get().persistSave();
    return goal;
  },

  updateGoal: (id, updates) => {
    set((state) => ({
      goals: state.goals.map((g) =>
        g.id === id ? { ...g, ...updates, updatedAt: new Date().toISOString() } : g
      ),
    }));
    get().persistSave();
    get().checkAchievements();
  },

  deleteGoal: (id) => {
    set((state) => ({
      goals: state.goals.filter((g) => g.id !== id),
      tasks: state.tasks.map((t) => (t.linkedGoalId === id ? { ...t, linkedGoalId: undefined } : t)),
    }));
    get().persistSave();
    get().checkAchievements();
  },

  updateGoalProgress: (id, progress) => {
    set((state) => ({
      goals: state.goals.map((g) =>
        g.id === id
          ? {
              ...g,
              currentProgress: Math.max(0, Math.min(progress, g.targetValue)),
              status: progress >= g.targetValue ? "Completed" : g.status,
              updatedAt: new Date().toISOString(),
            }
          : g
      ),
    }));
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  toggleGoalMilestone: (goalId, milestoneId) => {
    set((state) => ({
      goals: state.goals.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = g.milestones.map((m) => {
          if (m.id !== milestoneId) return m;
          return m.completed
            ? { ...m, completed: false, completedAt: undefined }
            : { ...m, completed: true, completedAt: new Date().toISOString() };
        });
        const allDone = milestones.every((m) => m.completed);
        return {
          ...g,
          milestones,
          status: allDone ? "Completed" : g.status,
          currentProgress: allDone ? g.targetValue : g.currentProgress,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  addHabit: (input) => {
    const now = new Date().toISOString();
    const habit: Habit = { id: generateId(), ...input, createdAt: now };
    set((state) => ({ habits: [habit, ...state.habits] }));
    get().persistSave();
    return habit;
  },

  updateHabit: (id, updates) => {
    set((state) => ({
      habits: state.habits.map((h) => (h.id === id ? { ...h, ...updates } : h)),
    }));
    get().persistSave();
  },

  deleteHabit: (id) => {
    set((state) => ({
      habits: state.habits.filter((h) => h.id !== id),
      habitCompletions: state.habitCompletions.filter((c) => c.habitId !== id),
    }));
    get().persistSave();
    get().recompute();
  },

  toggleHabit: (habitId, date) => {
    set((state) => {
      const exists = state.habitCompletions.find((c) => c.habitId === habitId && c.date === date);
      if (exists) {
        return {
          habitCompletions: state.habitCompletions.filter(
            (c) => !(c.habitId === habitId && c.date === date)
          ),
        };
      }
      return {
        habitCompletions: [
          ...state.habitCompletions,
          { id: generateId(), habitId, date, createdAt: new Date().toISOString() },
        ],
      };
    });
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  startFocusSession: (taskId, plannedMinutes = 25) => {
    const id = generateId();
    const session: FocusSession = {
      id,
      taskId,
      plannedMinutes,
      completedMinutes: 0,
      completed: false,
      startedAt: new Date().toISOString(),
    };
    set((state) => ({ focusSessions: [session, ...state.focusSessions] }));
    get().persistSave();
    return id;
  },

  endFocusSession: (sessionId, actualMinutes?: number) => {
    set((state) => ({
      focusSessions: state.focusSessions.map((s) =>
        s.id === sessionId
          ? { ...s, completed: true, endedAt: new Date().toISOString(), completedMinutes: actualMinutes ?? s.plannedMinutes }
          : s
      ),
    }));
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  deleteFocusSession: (id) => {
    set((state) => ({ focusSessions: state.focusSessions.filter((s) => s.id !== id) }));
    get().persistSave();
    get().recompute();
  },

  awardXP: (amount, reason, taskId) => {
    set((state) => ({
      xpTransactions: [
        ...state.xpTransactions,
        { id: generateId(), amount, reason, taskId, createdAt: new Date().toISOString() },
      ],
    }));
    get().persistSave();
    get().recompute();
    get().checkAchievements();
  },

  checkAchievements: () => {
    const state = get();
    const completedTasks = state.tasks.filter((t) => t.status === "Completed");
    const totalCompletedTasks = completedTasks.length;

    // Count completions per calendar day (historical, not just today).
    const completionsByDay = new Map<string, number>();
    completedTasks.forEach((t) => {
      if (!t.completedAt) return;
      const d = new Date(t.completedAt);
      if (isNaN(d.getTime())) return;
      const key = toDateKey(d);
      completionsByDay.set(key, (completionsByDay.get(key) ?? 0) + 1);
    });
    const maxCompletedInADay = Math.max(0, ...completionsByDay.values());
    const completedToday = completionsByDay.get(toDateKey(today())) ?? 0;
    const completedGoals = state.goals.filter((g) => g.status === "Completed").length;

    // Focus sessions only count once they've actually logged at least a minute.
    const completedFocusSessions = state.focusSessions.filter((s) => s.completed && (s.completedMinutes || 0) > 0).length;

    const ctx = {
      totalCompletedTasks,
      completedToday,
      maxCompletedInADay,
      streak: state.streak.current,
      longestStreak: state.streak.longest,
      completedGoals,
      completedFocusSessions,
    };

    const alreadyUnlocked = new Set(state.achievements.map((a) => a.achievementId));
    const newUnlocks: UserAchievement[] = [];

    const definitions: Array<{ key: string; title: string; description: string; icon: string; condition: (c: typeof ctx) => boolean }> = [
      { key: "first_step", title: "First Step", description: "Complete your first task.", icon: "CheckCircle", condition: (c) => c.totalCompletedTasks >= 1 },
      { key: "getting_serious", title: "Getting Serious", description: "Complete 10 tasks.", icon: "Target", condition: (c) => c.totalCompletedTasks >= 10 },
      { key: "century_club", title: "Century Club", description: "Complete 100 tasks.", icon: "Award", condition: (c) => c.totalCompletedTasks >= 100 },
      { key: "productive_day", title: "Productive Day", description: "Complete 10 tasks in one day.", icon: "Flame", condition: (c) => c.maxCompletedInADay >= 10 },
      { key: "early_bird", title: "Early Bird", description: "Complete a task before 8 AM.", icon: "Sun", condition: () => false },
      { key: "night_owl", title: "Night Owl", description: "Complete a task after 10 PM.", icon: "Moon", condition: () => false },
      { key: "consistency", title: "Consistency", description: "Maintain a 3-day streak.", icon: "Zap", condition: (c) => c.streak >= 3 },
      { key: "one_week_strong", title: "One Week Strong", description: "Maintain a 7-day streak.", icon: "Activity", condition: (c) => c.streak >= 7 },
      { key: "unstoppable", title: "Unstoppable", description: "Maintain a 30-day streak.", icon: "Award", condition: (c) => c.streak >= 30 },
      { key: "goal_crusher", title: "Goal Crusher", description: "Complete your first long-term goal.", icon: "Trophy", condition: (c) => c.completedGoals >= 1 },
      { key: "focus_master", title: "Focus Master", description: "Complete 10 focus sessions.", icon: "Clock", condition: (c) => c.completedFocusSessions >= 10 },
      { key: "perfect_day", title: "Perfect Day", description: "Complete every task planned for a day.", icon: "Star", condition: () => false },
    ];

    const earlyBird = completedTasks.some((t) => {
      if (!t.completedAt) return false;
      const d = new Date(t.completedAt);
      return !isNaN(d.getTime()) && d.getHours() >= 0 && d.getHours() < 8;
    });
    const nightOwl = completedTasks.some((t) => {
      if (!t.completedAt) return false;
      const d = new Date(t.completedAt);
      return !isNaN(d.getTime()) && d.getHours() >= 22;
    });

    // A perfect day = a past/today date (YYYY-MM-DD) that had at least one task and
    // every task scheduled for that date is completed.
    const byDate = new Map<string, Task[]>();
    state.tasks.forEach((t) => {
      const list = byDate.get(t.date) ?? [];
      list.push(t);
      byDate.set(t.date, list);
    });
    const todayKey = toDateKey(today());
    let perfectDay = false;
    for (const [dateKey, list] of byDate) {
      if (dateKey > todayKey) continue;
      if (list.length > 0 && list.every((t) => t.status === "Completed")) {
        perfectDay = true;
        break;
      }
    }

    for (const def of definitions) {
      if (alreadyUnlocked.has(def.key)) continue;
      let unlocked = false;
      switch (def.key) {
        case "early_bird": unlocked = earlyBird; break;
        case "night_owl": unlocked = nightOwl; break;
        case "perfect_day": unlocked = perfectDay; break;
        default: unlocked = def.condition(ctx); break;
      }
      if (unlocked) {
        const ua: UserAchievement = { id: generateId(), achievementId: def.key, unlockedAt: new Date().toISOString() };
        newUnlocks.push(ua);
      }
    }

    if (newUnlocks.length > 0) {
      set((s) => ({ achievements: [...s.achievements, ...newUnlocks] }));
      get().persistSave();
      if (get().settings.achievementNotifications) {
        newUnlocks.forEach((ua) => {
          const def = definitions.find((d) => d.key === ua.achievementId);
          get().addNotification({
            title: "Achievement unlocked!",
            body: `${def?.title} — ${def?.description}`,
            type: "achievement",
            read: false,
            link: "/achievements",
            dismissible: true,
          });
        });
      }
    }
  },

  recompute: () => {
    const { tasks, habitCompletions, focusSessions, xpTransactions } = get();
    const totalXP = xpTransactions.reduce((sum, t) => sum + t.amount, 0);
    const levelInfo = getLevelFromXP(totalXP);

    const activeDays = new Set<string>();
    tasks
      .filter((t) => t.status === "Completed" && t.completedAt)
      .forEach((t) => activeDays.add(toDateKey(new Date(t.completedAt!))));
    habitCompletions.forEach((c) => activeDays.add(c.date));
    focusSessions
      .filter((s) => s.completed && s.endedAt)
      .forEach((s) => activeDays.add(toDateKey(new Date(s.endedAt!))));

    // Current streak: consecutive active days ending today — or yesterday if today
    // hasn't had any activity yet (so the streak isn't shown as broken mid-day).
    let current = 0;
    let cursor = today();
    if (!activeDays.has(toDateKey(cursor))) cursor = subDays(cursor, 1);
    while (activeDays.has(toDateKey(cursor))) {
      current++;
      cursor = subDays(cursor, 1);
    }

    let longest = 0;
    let run = 0;
    const sorted = [...activeDays].sort();
    let prev: Date | null = null;
    for (const key of sorted) {
      const day = parseDateKey(key);
      if (!day) continue;
      if (prev && Math.round((day.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)) === 1) {
        run++;
      } else {
        run = 1;
      }
      longest = Math.max(longest, run);
      prev = day;
    }

    set({ totalXP, levelInfo, streak: { current, longest } });
  },

  persistSave: () => {
    const {
      tasks,
      goals,
      habits,
      habitCompletions,
      focusSessions,
      achievements,
      xpTransactions,
      notifications,
      notes,
      reflections,
      settings,
      profile,
    } = get();
    saveData({
      version: 1,
      tasks,
      goals,
      habits,
      habitCompletions,
      focusSessions,
      achievements,
      xpTransactions,
      notifications,
      notes,
      reflections,
      settings,
      profile,
    });
  },

  addNotification: (notification) => {
    const item: Notification = {
      id: generateId(),
      ...notification,
      createdAt: new Date().toISOString(),
    };
    set((state) => ({ notifications: [item, ...state.notifications] }));
    get().persistSave();
  },

  markNotificationRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    get().persistSave();
  },

  deleteNotification: (id) => {
    set((state) => ({ notifications: state.notifications.filter((n) => n.id !== id) }));
    get().persistSave();
  },

  clearNotifications: () => {
    set({ notifications: [] });
    get().persistSave();
  },

  addNote: (input) => {
    const now = new Date().toISOString();
    const note: Note = { id: generateId(), ...input, createdAt: now, updatedAt: now };
    set((state) => ({ notes: [note, ...state.notes] }));
    get().persistSave();
    return note;
  },

  updateNote: (id, updates) => {
    set((state) => ({
      notes: state.notes.map((n) =>
        n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n
      ),
    }));
    get().persistSave();
  },

  deleteNote: (id) => {
    set((state) => ({ notes: state.notes.filter((n) => n.id !== id) }));
    get().persistSave();
  },

  togglePinNote: (id) => {
    set((state) => ({
      notes: state.notes.map((n) =>
        n.id === id ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n
      ),
    }));
    get().persistSave();
  },

  upsertReflection: (input) => {
    const date = input.date || toDateKey(today());
    const existing = get().reflections.find((r) => r.date === date);
    const now = new Date().toISOString();
    if (existing) {
      set((state) => ({
        reflections: state.reflections.map((r) =>
          r.id === existing.id ? { ...r, ...input, date, updatedAt: now } : r
        ),
      }));
      get().persistSave();
      return existing;
    }
    const reflection: DailyReflection = {
      id: generateId(),
      date,
      q1: input.q1 ?? "",
      q2: input.q2 ?? "",
      q3: input.q3 ?? "",
      q4: input.q4 ?? "",
      q5: input.q5 ?? "",
      q6: input.q6 ?? "",
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ reflections: [reflection, ...state.reflections] }));
    get().persistSave();
    return reflection;
  },

  getReflectionForDate: (date) => {
    return get().reflections.find((r) => r.date === date);
  },
}));
