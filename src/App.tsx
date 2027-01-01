import * as React from "react";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { PageTransition } from "@/components/layout/PageTransition";
const Dashboard = React.lazy(() => import("@/pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const TasksPage = React.lazy(() => import("@/pages/Tasks").then((m) => ({ default: m.TasksPage })));
const DailyPlanner = React.lazy(() => import("@/pages/DailyPlanner").then((m) => ({ default: m.DailyPlanner })));
const CalendarPage = React.lazy(() => import("@/pages/Calendar").then((m) => ({ default: m.CalendarPage })));
const GoalsPage = React.lazy(() => import("@/pages/Goals").then((m) => ({ default: m.GoalsPage })));
const HabitsPage = React.lazy(() => import("@/pages/Habits").then((m) => ({ default: m.HabitsPage })));
const FocusMode = React.lazy(() => import("@/pages/FocusMode").then((m) => ({ default: m.FocusMode })));
const AnalyticsPage = React.lazy(() => import("@/pages/Analytics").then((m) => ({ default: m.AnalyticsPage })));
const AchievementsPage = React.lazy(() => import("@/pages/Achievements").then((m) => ({ default: m.AchievementsPage })));
const NotesPage = React.lazy(() => import("@/pages/Notes").then((m) => ({ default: m.NotesPage })));
const SettingsPage = React.lazy(() => import("@/pages/Settings").then((m) => ({ default: m.SettingsPage })));
import { useAppStore } from "@/stores/appStore";
import { applyThemeToDocument } from "@/hooks/useTheme";
import { Zap } from "lucide-react";

function RoutesContent() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/tasks" element={<TasksPage />} />
      <Route path="/planner" element={<DailyPlanner />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/goals" element={<GoalsPage />} />
      <Route path="/habits" element={<HabitsPage />} />
      <Route path="/focus" element={<FocusMode />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="/achievements" element={<AchievementsPage />} />
      <Route path="/notes" element={<NotesPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  const [initialized, setInitialized] = React.useState(false);

  React.useEffect(() => {
    useAppStore
      .getState()
      .init()
      .finally(() => {
        // Apply the saved theme + accent before the first screen paints.
        const { theme, accentColor } = useAppStore.getState().settings;
        applyThemeToDocument(theme, accentColor);
        setInitialized(true);
      });
  }, []);

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-primary text-white shadow-lg shadow-primary/30 animate-pulse">
            <Zap strokeWidth={2.25} className="h-6 w-6" />
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold tracking-tight text-foreground">LEVEL UP</h2>
            <p className="mt-1 text-xs text-muted-foreground">Loading your productivity system…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <BrowserRouter basename="/">
      <MainLayout>
        <PageTransition>
          <React.Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
            <RoutesContent />
          </React.Suspense>
        </PageTransition>
      </MainLayout>
    </BrowserRouter>
    </MotionConfig>
  );
}
