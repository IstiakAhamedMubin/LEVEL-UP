import { SyncBadge } from "@/cloud/AccountUI";
import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Bell,
  Plus,
  CheckCheck,
  Trash2,
  Settings as SettingsIcon,
  Moon,
  Sun,
  Monitor,
  CheckCircle,
  Clock,
  Trophy,
  Zap,
  Flame,
  AlertTriangle,
  Inbox,
  X,
} from "lucide-react";
import { format } from "date-fns";
import { SidebarTrigger } from "./Sidebar";
import { Dropdown, type DropdownItem } from "@/components/ui/dropdown";
import { useTheme } from "@/hooks/useTheme";
import { useAppStore } from "@/stores/appStore";
import type { Notification } from "@/types";
import { cn } from "@/lib/utils";

const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/tasks": "My Tasks",
  "/planner": "Daily Planner",
  "/calendar": "Calendar",
  "/goals": "Goals",
  "/habits": "Habits",
  "/focus": "Focus Mode",
  "/analytics": "Analytics",
  "/achievements": "Achievements",
  "/notes": "Notes & Journal",
  "/settings": "Settings",
};

const NOTIF_ICONS: Record<Notification["type"], React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  task: CheckCircle,
  deadline: AlertTriangle,
  achievement: Trophy,
  levelup: Zap,
  streak: Flame,
  system: Bell,
};

const NOTIF_COLORS: Record<Notification["type"], string> = {
  task: "text-success bg-success/10",
  deadline: "text-destructive bg-destructive/10",
  achievement: "text-warning bg-warning/10",
  levelup: "text-primary bg-primary/10",
  streak: "text-orange-500 bg-orange-500/10",
  system: "text-sky-500 bg-sky-500/10",
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

interface TopNavProps {
  onOpenMobileNav: () => void;
  onOpenSearch: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onOpenMobileNav, onOpenSearch }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    notifications,
    markNotificationRead,
    clearNotifications,
    profile,
    updateSettings,
  } = useAppStore();
  const { theme, toggleTheme } = useTheme();

  const [userOpen, setUserOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const notifRef = React.useRef<HTMLDivElement>(null);

  const unread = notifications.filter((n) => !n.read).length;
  const dateStr = format(new Date(), "EEE, MMM d");
  const pageTitle = PAGE_TITLES[location.pathname] ?? "LEVEL UP";

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;

  React.useEffect(() => {
    if (!notifOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [notifOpen]);

  const openNotification = (n: Notification) => {
    markNotificationRead(n.id);
    setNotifOpen(false);
    if (n.link) navigate(n.link);
  };

  const userItems: DropdownItem[] = [
    {
      label: "Settings",
      icon: <SettingsIcon strokeWidth={2} className="h-4 w-4" />,
      onClick: () => navigate("/settings"),
    },
    {
      label: `Theme: ${theme === "dark" ? "Dark" : theme === "light" ? "Light" : "System"}`,
      icon: <ThemeIcon strokeWidth={2} className="h-4 w-4" />,
      onClick: () => updateSettings({ theme: theme === "dark" ? "light" : theme === "light" ? "system" : "dark" }),
    },
    {
      label: "Toggle theme",
      icon: theme === "dark" ? <Sun strokeWidth={2} className="h-4 w-4" /> : <Moon strokeWidth={2} className="h-4 w-4" />,
      onClick: toggleTheme,
    },
  ];

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border/60 bg-background/75 px-4 backdrop-blur-xl md:px-6">
      <SidebarTrigger onClick={onOpenMobileNav} />

      <div className="hidden sm:flex flex-col min-w-0">
        <span className="text-sm font-semibold leading-tight truncate">{pageTitle}</span>
        <span className="text-[11px] text-muted-foreground leading-tight">{dateStr}</span>
      </div>

      <div className="flex flex-1 justify-center px-2 sm:px-4">
        <button
          type="button"
          onClick={onOpenSearch}
          className="group flex h-9.5 w-full max-w-md items-center gap-2.5 rounded-xl border border-border/70 bg-card/50 px-3.5 text-sm text-muted-foreground transition-all hover:border-primary/40 hover:bg-card hover:text-foreground"
          aria-label="Search tasks, goals, habits, notes"
        >
          <Search strokeWidth={2} className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate text-left">Search or jump to…</span>
          <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded-md border border-border bg-secondary px-1.5 text-[10px] font-medium text-muted-foreground">
            <span className="text-xs leading-none">⌘</span>K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => navigate("/tasks?new=1")}
          className="hidden md:inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-border/70 bg-card/50 px-3.5 text-sm font-medium text-foreground transition-all hover:border-primary/40 hover:bg-card"
        >
          <Plus strokeWidth={2} className="h-4 w-4" />
          New task
        </button>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className={cn(
              "relative flex h-9.5 w-9.5 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              notifOpen && "bg-accent text-foreground"
            )}
            aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
            aria-expanded={notifOpen}
            aria-haspopup="true"
          >
            <Bell strokeWidth={2} className="h-[18px] w-[18px]" />
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white ring-2 ring-background">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-12 z-50 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">Notifications</h3>
                    {unread > 0 && (
                      <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        {unread} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => notifications.forEach((n) => !n.read && markNotificationRead(n.id))}
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
                        disabled={unread === 0}
                      >
                        <CheckCheck strokeWidth={2} className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearNotifications}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Clear all notifications"
                        title="Clear all"
                      >
                        <Trash2 strokeWidth={2} className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-[380px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center px-6 py-10 text-center">
                      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                        <Inbox strokeWidth={2} className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-medium">You're all caught up</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Task activity, achievements and level-ups will show up here.
                      </p>
                    </div>
                  ) : (
                    notifications.slice(0, 30).map((n) => {
                      const Icon = NOTIF_ICONS[n.type] ?? Bell;
                      return (
                        <div
                          key={n.id}
                          className={cn(
                            "group relative flex items-start gap-3 border-b border-border/40 px-4 py-3 transition-colors last:border-b-0 hover:bg-accent/50",
                            !n.read && "bg-primary/[0.04]"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => openNotification(n)}
                            className="flex flex-1 items-start gap-3 text-left min-w-0"
                          >
                            <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", NOTIF_COLORS[n.type] ?? NOTIF_COLORS.system)}>
                              <Icon strokeWidth={2} className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2">
                                <span className={cn("truncate text-sm", n.read ? "font-medium text-muted-foreground" : "font-semibold text-foreground")}>
                                  {n.title}
                                </span>
                                {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                              </span>
                              <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>
                              <span className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground/80">
                                <Clock strokeWidth={2} className="h-3 w-3" /> {relativeTime(n.createdAt)}
                              </span>
                            </span>
                          </button>
                          {n.dismissible && (
                            <button
                              type="button"
                              onClick={() => useAppStore.getState().deleteNotification(n.id)}
                              className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100"
                              aria-label="Dismiss notification"
                            >
                              <X strokeWidth={2} className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <SyncBadge />

        <Dropdown
          open={userOpen}
          onOpenChange={setUserOpen}
          align="right"
          items={userItems}
          trigger={
          <button
              type="button"
              className="flex h-9.5 w-9.5 items-center justify-center rounded-xl bg-gradient-primary text-sm font-bold text-white shadow-lg shadow-primary/25 transition-transform hover:scale-105"
              aria-label="Account menu"
            >
              {(profile.name || "U").charAt(0).toUpperCase()}
            </button>
          }
        />
      </div>
    </header>
  );
};
