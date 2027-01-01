export type Category =
  | "University"
  | "DSA & Competitive Programming"
  | "Software Development"
  | "Research"
  | "Personal"
  | "Health & Fitness"
  | "Reading"
  | "Other";

export type Priority = "High" | "Medium" | "Low";

export type TaskStatus = "Pending" | "In Progress" | "Completed" | "Missed";

export type RecurrenceFrequency = "none" | "daily" | "weekly" | "monthly";

export interface Task {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:MM
  endTime?: string;
  estimatedDuration?: number; // minutes
  category: Category;
  priority: Priority;
  status: TaskStatus;
  notes?: string;
  deadline?: string; // YYYY-MM-DD
  recurrence: {
    frequency: RecurrenceFrequency;
    interval: number; // every N days/weeks/months
    weekdays?: number[]; // 0-6 for weekly
    endDate?: string;
  };
  linkedGoalId?: string;
  reminder?: boolean;
  reminderTime?: string; // HH:MM
  completedAt?: string; // ISO
  /** Original start of a repeating series; `date` is its next due occurrence. */
  anchorDate?: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface TaskInput {
  title: string;
  description: string;
  date: string;
  startTime?: string;
  endTime?: string;
  estimatedDuration?: number;
  category: Category;
  priority: Priority;
  status: TaskStatus;
  notes?: string;
  deadline?: string;
  recurrence: Task["recurrence"];
  linkedGoalId?: string;
  reminder?: boolean;
  reminderTime?: string;
}

export interface GoalStatusValue {
  value: "Active" | "Paused" | "Completed" | "Archived";
  label: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: Category;
  startDate: string;
  targetDate: string;
  targetValue: number; // e.g. number of tasks/hits
  currentProgress: number;
  status: "Active" | "Paused" | "Completed" | "Archived";
  notes?: string;
  milestones: GoalMilestone[];
  createdAt: string;
  updatedAt: string;
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  frequency: "daily" | "weekdays" | "weekly";
  targetDays: number[]; // weekdays 0-6
  startDate: string;
  reminderTime?: string;
  createdAt: string;
}

export interface HabitCompletion {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface FocusSession {
  id: string;
  taskId?: string;
  plannedMinutes: number;
  completedMinutes: number;
  completed: boolean;
  startedAt: string; // ISO
  endedAt?: string;
}

export interface AchievementDefinition {
  id: string;
  key: string;
  title: string;
  description: string;
  icon: string; // lucide icon name
  condition: (ctx: AchievementContext) => boolean;
}

export interface AchievementContext {
  totalCompletedTasks: number;
  completedToday: number;
  streak: number;
  longestStreak: number;
  completedGoals: number;
  completedFocusSessions: number;
  firstTaskCompletedAt?: string;
}

export interface UserAchievement {
  id: string;
  achievementId: string;
  unlockedAt: string;
}

export interface XPTransaction {
  id: string;
  amount: number;
  reason: string;
  taskId?: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  type: "task" | "deadline" | "achievement" | "levelup" | "streak" | "system";
  read: boolean;
  link?: string;
  createdAt: string;
  dismissible: boolean;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyReflection {
  id: string;
  date: string;
  q1: string; // accomplishments
  q2: string; // what went wrong
  q3: string; // distractions
  q4: string; // learned
  q5: string; // improve tomorrow
  q6: string; // grateful
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  theme: "dark" | "light" | "system";
  accentColor: string;
  dailyTaskTarget: number;
  dailyFocusTarget: number; // minutes
  weekStart: 0 | 1; // Sunday/Monday
  workingHoursStart: string;
  workingHoursEnd: string;
  taskReminders: boolean;
  deadlineReminders: boolean;
  achievementNotifications: boolean;
  browserNotifications: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  avatar?: string;
  bio?: string;
  createdAt: string;
}

export interface StorageData {
  version: number;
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
}

export const STORAGE_VERSION = 1;

export const STORAGE_KEY = "levelup_data";

export const PRIORITY_CONFIG: Record<Priority, { xp: number; color: string; label: string }> = {
  High: { xp: 30, color: "destructive", label: "High" },
  Medium: { xp: 20, color: "warning", label: "Medium" },
  Low: { xp: 10, color: "secondary", label: "Low" },
};

export const XP_PER_PRIORITY: Record<Priority, number> = {
  High: 30,
  Medium: 20,
  Low: 10,
};

export const LEVELS: Array<{ level: number; title: string }> = [
  { level: 1, title: "Beginner" },
  { level: 2, title: "Getting Started" },
  { level: 3, title: "Consistent" },
  { level: 4, title: "Focused" },
  { level: 5, title: "Disciplined" },
  { level: 6, title: "Productive" },
  { level: 7, title: "High Performer" },
  { level: 8, title: "Master" },
  { level: 9, title: "Elite" },
  { level: 10, title: "Legendary" },
];

export function xpRequiredForLevel(level: number): number {
  // cumulative XP needed to reach `level`: sum of 100*i for i in 1..level-1
  if (level <= 1) return 0;
  return 50 * level * (level - 1);
}

export function getLevelFromXP(totalXP: number): { level: number; title: string; xpForCurrent: number; xpForNext: number; progress: number } {
  let level = 1;
  let xpForCurrent = 0;
  let xpForNext = xpRequiredForLevel(2);
  const maxLevel = LEVELS[LEVELS.length - 1].level;
  for (const l of LEVELS) {
    const need = xpRequiredForLevel(l.level);
    if (totalXP >= need) {
      level = l.level;
      xpForCurrent = need;
      xpForNext = l.level < maxLevel ? xpRequiredForLevel(l.level + 1) : need;
    } else {
      break;
    }
  }
  const progress = xpForNext > xpForCurrent ? (totalXP - xpForCurrent) / (xpForNext - xpForCurrent) : 1;
  const levelDef = LEVELS.find((l) => l.level === level) || LEVELS[LEVELS.length - 1];
  return { level, title: levelDef.title, xpForCurrent, xpForNext, progress: clamp01(progress) };
}

function clamp01(v: number): number {
  return Math.min(Math.max(v, 0), 1);
}

export const DEFAULT_CATEGORIES: Category[] = [
  "University",
  "DSA & Competitive Programming",
  "Software Development",
  "Research",
  "Personal",
  "Health & Fitness",
  "Reading",
  "Other",
];

export const DEFAULT_SETTINGS: UserSettings = {
  theme: "dark",
  accentColor: "purple",
  dailyTaskTarget: 5,
  dailyFocusTarget: 120,
  weekStart: 1,
  workingHoursStart: "09:00",
  workingHoursEnd: "18:00",
  taskReminders: true,
  deadlineReminders: true,
  achievementNotifications: true,
  browserNotifications: false,
};

export const DEFAULT_PROFILE: Omit<UserProfile, "id" | "createdAt"> = {
  name: "User",
  bio: "Level up your productivity",
};

export const MOTIVATIONAL_QUOTES = [
  "Consistency beats intensity.",
  "One step forward is still progress.",
  "Your future is built by what you do today.",
  "Discipline is the bridge between goals and accomplishment.",
  "Small daily improvements are the key to extraordinary results.",
  "The secret of getting ahead is getting started.",
  "Don't wait for the perfect moment. Take the moment and make it perfect.",
  "Progress, not perfection.",
];

export const GREETINGS = [
  { label: "Good Morning", start: 5, end: 12 },
  { label: "Good Afternoon", start: 12, end: 17 },
  { label: "Good Evening", start: 17, end: 21 },
  { label: "Good Night", start: 21, end: 24 },
  { label: "Good Night", start: 0, end: 5 },
];

export function getGreeting(): string {
  const hour = new Date().getHours();
  for (const g of GREETINGS) {
    if (g.start < g.end) {
      if (hour >= g.start && hour < g.end) return g.label;
    } else {
      if (hour >= g.start || hour < g.end) return g.label;
    }
  }
  return "Hello";
}
