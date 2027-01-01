import {
  STORAGE_VERSION,
  STORAGE_KEY,
  DEFAULT_SETTINGS,
  DEFAULT_PROFILE,
} from "@/types";
import type { StorageData } from "@/types";
import { generateId, toDateKey, today, addDays } from "@/lib/utils";

const VERSION_KEY = `${STORAGE_KEY}_version`;

export class StorageError extends Error {
  public readonly cause?: unknown;
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "StorageError";
    this.cause = cause;
  }
}

function nowISO(): string {
  return new Date().toISOString();
}

export function emptyData(): StorageData {
  const id = generateId();
  return {
    version: STORAGE_VERSION,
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
    profile: { id, name: DEFAULT_PROFILE.name, bio: DEFAULT_PROFILE.bio, createdAt: nowISO() },
  };
}

export function loadData(): StorageData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const data = emptyData();
      saveData(data, { silent: true });
      return data;
    }
    const parsed = JSON.parse(raw) as Partial<StorageData>;
    const migrated = migrate(parsed);
    // Backfill missing collections defensively
    const data: StorageData = {
      version: migrated.version ?? STORAGE_VERSION,
      tasks: migrated.tasks ?? [],
      goals: migrated.goals ?? [],
      habits: migrated.habits ?? [],
      habitCompletions: migrated.habitCompletions ?? [],
      focusSessions: migrated.focusSessions ?? [],
      achievements: migrated.achievements ?? [],
      xpTransactions: migrated.xpTransactions ?? [],
      notifications: migrated.notifications ?? [],
      notes: migrated.notes ?? [],
      reflections: migrated.reflections ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(migrated.settings ?? {}) },
      profile: migrated.profile ?? { id: generateId(), name: DEFAULT_PROFILE.name, bio: DEFAULT_PROFILE.bio, createdAt: nowISO() },
    };
    saveData(data, { silent: true });
    return data;
  } catch (err) {
    throw new StorageError("Failed to read application data from localStorage", err);
  }
}

export function saveData(data: StorageData, { silent = false }: { silent?: boolean } = {}): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    localStorage.setItem(VERSION_KEY, String(data.version));
    if (!silent) {
      window.dispatchEvent(new CustomEvent("levelup-data-change"));
    }
  } catch (err) {
    throw new StorageError("Failed to write application data to localStorage", err);
  }
}

export function exportData(): string {
  const data = loadData();
  const exportBlob = {
    version: data.version,
    exportedAt: new Date().toISOString(),
    data,
  };
  return JSON.stringify(exportBlob, null, 2);
}

export function importData(json: string): StorageData {
  let parsed: { data?: Partial<StorageData> & { version?: number }; version?: number };
  try {
    parsed = JSON.parse(json);
  } catch (err) {
    throw new StorageError("Invalid JSON file", err);
  }
  const data: Partial<StorageData> & { version?: number } = parsed?.data ?? parsed;
  if (!data || !Array.isArray(data.tasks)) {
    throw new StorageError("Backup file does not contain valid application data");
  }
  const merged = migrate(data);
  const valid: StorageData = {
    version: STORAGE_VERSION,
    tasks: Array.isArray(merged.tasks) ? merged.tasks : [],
    goals: Array.isArray(merged.goals) ? merged.goals : [],
    habits: Array.isArray(merged.habits) ? merged.habits : [],
    habitCompletions: Array.isArray(merged.habitCompletions) ? merged.habitCompletions : [],
    focusSessions: Array.isArray(merged.focusSessions) ? merged.focusSessions : [],
    achievements: Array.isArray(merged.achievements) ? merged.achievements : [],
    xpTransactions: Array.isArray(merged.xpTransactions) ? merged.xpTransactions : [],
    notifications: Array.isArray(merged.notifications) ? merged.notifications : [],
    notes: Array.isArray(merged.notes) ? merged.notes : [],
    reflections: Array.isArray(merged.reflections) ? merged.reflections : [],
    settings: { ...DEFAULT_SETTINGS, ...(merged.settings ?? {}) },
    profile: merged.profile ?? { id: generateId(), name: DEFAULT_PROFILE.name, bio: DEFAULT_PROFILE.bio, createdAt: nowISO() },
  };
  saveData(valid);
  return valid;
}

export function clearAllData(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(VERSION_KEY);
  const data = emptyData();
  saveData(data);
}

export function migrate(data: Partial<StorageData> & { version?: number }): StorageData {
  const version = data.version ?? 0;
  if (version >= STORAGE_VERSION) {
    return data as StorageData;
  }
  // Future migrations go here. Each migration upgrades from N to N+1.
  let migrated: StorageData = {
    version: 1,
    tasks: data.tasks ?? [],
    goals: data.goals ?? [],
    habits: data.habits ?? [],
    habitCompletions: data.habitCompletions ?? [],
    focusSessions: data.focusSessions ?? [],
    achievements: data.achievements ?? [],
    xpTransactions: data.xpTransactions ?? [],
    notifications: data.notifications ?? [],
    notes: data.notes ?? [],
    reflections: data.reflections ?? [],
    settings: data.settings ?? DEFAULT_SETTINGS,
    profile: data.profile ?? { id: generateId(), name: DEFAULT_PROFILE.name, bio: DEFAULT_PROFILE.bio, createdAt: nowISO() },
  };
  return migrated;
}

export function getDemoSeedData(): Partial<StorageData> {
  const todayDate = today();
  const iso = (offsetDays: number, hour = 10, minute = 0) => {
    const d = addDays(todayDate, offsetDays);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  const key = (offsetDays: number) => toDateKey(addDays(todayDate, offsetDays));

  const goalId = generateId();
  const tasks: StorageData["tasks"] = [];

  const addTask = (
    title: string,
    opts: {
      dateOffset: number;
      startTime?: string;
      endTime?: string;
      category: StorageData["tasks"][number]["category"];
      priority: StorageData["tasks"][number]["priority"];
      status: StorageData["tasks"][number]["status"];
      description?: string;
      completedOffset?: number;
      completedHour?: number;
      linkedGoalId?: string;
    }
  ) => {
    const completed = opts.status === "Completed" && opts.completedOffset !== undefined;
    const id = generateId();
    tasks.push({
      id,
      title,
      description: opts.description ?? "",
      date: key(opts.dateOffset),
      startTime: opts.startTime,
      endTime: opts.endTime,
      estimatedDuration: 60,
      category: opts.category,
      priority: opts.priority,
      status: opts.status,
      notes: "",
      deadline: undefined,
      recurrence: { frequency: "none", interval: 1 },
      linkedGoalId: opts.linkedGoalId,
      reminder: false,
      reminderTime: undefined,
      completedAt: completed ? iso(opts.completedOffset!, opts.completedHour ?? 10) : undefined,
      createdAt: iso(Math.min(opts.dateOffset, 0) - 1, 9),
      updatedAt: completed ? iso(opts.completedOffset!, opts.completedHour ?? 10) : iso(Math.min(opts.dateOffset, 0), 9),
    });
  };

  // Today
  addTask("Deep work: build portfolio project", { dateOffset: 0, startTime: "09:00", endTime: "10:30", category: "Software Development", priority: "High", status: "Completed", completedOffset: 0, completedHour: 7, linkedGoalId: goalId, description: "Ship the projects section and deploy to production." });
  addTask("Solve 3 graph problems", { dateOffset: 0, startTime: "11:00", endTime: "12:00", category: "DSA & Competitive Programming", priority: "High", status: "Completed", completedOffset: 0, completedHour: 11, linkedGoalId: goalId });
  addTask("Review lecture notes", { dateOffset: 0, startTime: "14:00", endTime: "15:00", category: "University", priority: "Medium", status: "In Progress" });
  addTask("Evening run — 5 km", { dateOffset: 0, startTime: "18:30", endTime: "19:15", category: "Health & Fitness", priority: "Medium", status: "Pending" });
  addTask("Read 20 pages of 'Deep Work'", { dateOffset: 0, category: "Reading", priority: "Low", status: "Pending" });

  // Tomorrow
  addTask("Mock interview with study group", { dateOffset: 1, startTime: "16:00", endTime: "17:00", category: "Software Development", priority: "High", status: "Pending" });
  addTask("Submit research summary", { dateOffset: 1, startTime: "12:00", endTime: "13:00", category: "Research", priority: "Medium", status: "Pending" });

  // Previous days (for charts, streak and the heatmap)
  addTask("Finish DSA contest", { dateOffset: -1, startTime: "19:00", endTime: "20:30", category: "DSA & Competitive Programming", priority: "High", status: "Completed", completedOffset: -1, completedHour: 20, linkedGoalId: goalId });
  addTask("Update project README", { dateOffset: -1, startTime: "10:00", endTime: "11:00", category: "Software Development", priority: "Medium", status: "Completed", completedOffset: -1, completedHour: 10 });
  addTask("Study session: dynamic programming", { dateOffset: -2, startTime: "09:00", endTime: "10:00", category: "DSA & Competitive Programming", priority: "High", status: "Completed", completedOffset: -2, completedHour: 9, linkedGoalId: goalId });
  addTask("Workout", { dateOffset: -2, startTime: "07:00", endTime: "07:45", category: "Health & Fitness", priority: "Medium", status: "Completed", completedOffset: -2, completedHour: 7 });
  addTask("Write weekly reflection", { dateOffset: -3, startTime: "20:00", endTime: "20:30", category: "Personal", priority: "Low", status: "Completed", completedOffset: -3, completedHour: 20 });
  addTask("Problem set: arrays & strings", { dateOffset: -4, startTime: "10:00", endTime: "11:30", category: "DSA & Competitive Programming", priority: "Medium", status: "Completed", completedOffset: -4, completedHour: 10, linkedGoalId: goalId });
  addTask("Team sync", { dateOffset: -4, startTime: "15:00", endTime: "15:30", category: "Software Development", priority: "Medium", status: "Missed" });
  addTask("Research paper notes", { dateOffset: -5, startTime: "13:00", endTime: "14:00", category: "Research", priority: "Medium", status: "Completed", completedOffset: -5, completedHour: 13 });

  // Recurring daily habit-like task
  tasks.push({
    id: generateId(),
    title: "Daily planning (10 min)",
    description: "Plan the top three priorities for the day.",
    date: key(-6),
    startTime: "08:30",
    endTime: "08:40",
    estimatedDuration: 10,
    category: "Personal",
    priority: "Low",
    status: "Pending",
    notes: "",
    recurrence: { frequency: "daily", interval: 1 },
    reminder: false,
    createdAt: iso(-6, 8),
    updatedAt: iso(-6, 8),
  });

  const xpTransactions: StorageData["xpTransactions"] = tasks
    .filter((t) => t.status === "Completed" && t.completedAt)
    .map((t) => ({
      id: generateId(),
      amount: t.priority === "High" ? 30 : t.priority === "Medium" ? 20 : 10,
      reason: `task:complete:${t.id}:${toDateKey(new Date(t.completedAt!))}`,
      taskId: t.id,
      createdAt: t.completedAt!,
    }));

  const habitA = generateId();
  const habitB = generateId();
  const habitCompletions: StorageData["habitCompletions"] = [];
  [-5, -4, -3, -2, -1, 0].forEach((offset) => {
    habitCompletions.push({ id: generateId(), habitId: habitA, date: key(offset), createdAt: iso(offset, 20) });
    const day = addDays(todayDate, offset).getDay();
    if (day >= 1 && day <= 5) {
      habitCompletions.push({ id: generateId(), habitId: habitB, date: key(offset), createdAt: iso(offset, 7) });
    }
  });

  const focusSessions: StorageData["focusSessions"] = [
    { id: generateId(), taskId: tasks[0].id, plannedMinutes: 25, completedMinutes: 25, completed: true, startedAt: iso(0, 7), endedAt: iso(0, 7, 25) },
    { id: generateId(), taskId: tasks[1].id, plannedMinutes: 50, completedMinutes: 50, completed: true, startedAt: iso(0, 9), endedAt: iso(0, 9, 50) },
    { id: generateId(), plannedMinutes: 25, completedMinutes: 25, completed: true, startedAt: iso(-1, 18), endedAt: iso(-1, 18, 25) },
    { id: generateId(), plannedMinutes: 45, completedMinutes: 40, completed: true, startedAt: iso(-2, 9), endedAt: iso(-2, 9, 45) },
    { id: generateId(), plannedMinutes: 25, completedMinutes: 25, completed: true, startedAt: iso(-4, 10), endedAt: iso(-4, 10, 25) },
    { id: generateId(), plannedMinutes: 30, completedMinutes: 30, completed: true, startedAt: iso(-5, 13), endedAt: iso(-5, 13, 30) },
  ];

  return {
    tasks: tasks.reverse(),
    goals: [
      {
        id: goalId,
        title: "Complete 100 DSA problems",
        description: "Solve 100 problems on LeetCode/Codeforces to sharpen problem-solving skills.",
        category: "DSA & Competitive Programming",
        startDate: key(-30),
        targetDate: key(60),
        targetValue: 100,
        currentProgress: 24,
        status: "Active",
        notes: "Focus on medium and hard problems.",
        milestones: [
          { id: generateId(), title: "Solve 25 problems", completed: true, completedAt: iso(-20) },
          { id: generateId(), title: "Solve 50 problems", completed: false },
          { id: generateId(), title: "Solve 100 problems", completed: false },
        ],
        createdAt: iso(-30),
        updatedAt: iso(-1),
      },
      {
        id: generateId(),
        title: "Ship three portfolio projects",
        description: "Design, build and deploy three polished projects.",
        category: "Software Development",
        startDate: key(-14),
        targetDate: key(45),
        targetValue: 3,
        currentProgress: 1,
        status: "Active",
        notes: "",
        milestones: [
          { id: generateId(), title: "Portfolio site redesign", completed: true, completedAt: iso(-6) },
          { id: generateId(), title: "Task manager app", completed: false },
          { id: generateId(), title: "Analytics dashboard", completed: false },
        ],
        createdAt: iso(-14),
        updatedAt: iso(-6),
      },
    ],
    habits: [
      {
        id: habitA,
        name: "Daily DSA practice",
        description: "Solve at least one coding problem every day.",
        frequency: "daily",
        targetDays: [0, 1, 2, 3, 4, 5, 6],
        startDate: key(-10),
        reminderTime: "20:00",
        createdAt: iso(-10),
      },
      {
        id: habitB,
        name: "Morning workout",
        description: "30 minutes of exercise on weekdays.",
        frequency: "weekdays",
        targetDays: [1, 2, 3, 4, 5],
        startDate: key(-10),
        reminderTime: "07:00",
        createdAt: iso(-10),
      },
    ],
    habitCompletions,
    focusSessions,
    achievements: [],
    xpTransactions,
    notes: [
      {
        id: generateId(),
        title: "Weekly reflection",
        content: "What went well this week?\n- Shipped the portfolio project\n- Stayed consistent with DSA practice\n- Kept workouts on weekdays\n\nWhat to improve:\n- Start deep work before checking messages",
        tags: ["reflection", "weekly"],
        pinned: true,
        createdAt: iso(-1, 20),
        updatedAt: iso(-1, 20),
      },
    ],
    reflections: [],
    notifications: [
      {
        id: generateId(),
        title: "Sample data loaded",
        body: "Explore the app with example tasks, goals, habits and focus sessions. Reset in Settings to start fresh.",
        type: "system",
        read: false,
        link: "/",
        createdAt: nowISO(),
        dismissible: true,
      },
    ],
    settings: DEFAULT_SETTINGS,
    profile: { id: generateId(), name: "Alex", bio: "Level up your productivity", createdAt: nowISO() },
  };
}
