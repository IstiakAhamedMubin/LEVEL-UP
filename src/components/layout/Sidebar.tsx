import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  CheckCircle,
  Calendar,
  CalendarDays,
  Target,
  Flame,
  Clock,
  BarChart3,
  Award,
  FileText,
  Settings,
  Menu,
  X,
  Moon,
  Sun,
  Monitor,
  ChevronLeft,
  ChevronRight,
  Zap,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { useTheme } from "@/hooks/useTheme";
import { useAppStore } from "@/stores/appStore";
import { cn } from "@/lib/utils";

type IconType = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const NAV_SECTIONS: Array<{ label: string; items: Array<{ key: string; label: string; icon: IconType; path: string }> }> = [
  {
    label: "Overview",
    items: [
      { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/" },
      { key: "tasks", label: "My Tasks", icon: CheckCircle, path: "/tasks" },
      { key: "planner", label: "Daily Planner", icon: Calendar, path: "/planner" },
      { key: "calendar", label: "Calendar", icon: CalendarDays, path: "/calendar" },
    ],
  },
  {
    label: "Growth",
    items: [
      { key: "goals", label: "Goals", icon: Target, path: "/goals" },
      { key: "habits", label: "Habits", icon: Flame, path: "/habits" },
      { key: "focus", label: "Focus Mode", icon: Clock, path: "/focus" },
      { key: "analytics", label: "Analytics", icon: BarChart3, path: "/analytics" },
      { key: "achievements", label: "Achievements", icon: Award, path: "/achievements" },
    ],
  },
  {
    label: "Personal",
    items: [
      { key: "notes", label: "Notes & Journal", icon: FileText, path: "/notes" },
      { key: "settings", label: "Settings", icon: Settings, path: "/settings" },
    ],
  },
];

const THEME_META: Record<string, { label: string; icon: IconType }> = {
  dark: { label: "Dark", icon: Moon },
  light: { label: "Light", icon: Sun },
  system: { label: "System", icon: Monitor },
};

function isActivePath(pathname: string, path: string) {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

interface SidebarContentProps {
  collapsed: boolean;
  onNavigate?: () => void;
  onCollapseToggle?: () => void;
}

const SidebarContent: React.FC<SidebarContentProps> = ({ collapsed, onNavigate, onCollapseToggle }) => {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { levelInfo, totalXP, profile } = useAppStore();
  const ThemeIcon = THEME_META[theme]?.icon ?? Moon;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Brand */}
      <div className={cn("flex h-16 shrink-0 items-center gap-2.5 px-4", collapsed && "justify-center px-2")}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0" aria-label="LEVEL UP home">
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-white shadow-lg shadow-primary/30">
            <Zap strokeWidth={2.25} className="h-4.5 w-4.5" />
          </span>
          {!collapsed && (
            <span className="flex flex-col leading-none min-w-0">
              <span className="text-[15px] font-bold tracking-tight text-foreground">LEVEL UP</span>
              <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground mt-1">Productivity OS</span>
            </span>
          )}
        </Link>
        {!collapsed && onCollapseToggle && (
          <button
            type="button"
            onClick={onCollapseToggle}
            className="ml-auto hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronLeft strokeWidth={2} className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3 pb-4 pt-2 space-y-5">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            {!collapsed && (
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                {section.label}
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActivePath(location.pathname, item.path);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.key}
                    to={item.path}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      collapsed && "justify-center px-0",
                      active
                        ? "bg-primary/10 text-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-indicator"
                        className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                    <Icon
                      strokeWidth={2}
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition-colors",
                        active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {!collapsed && active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Level + footer */}
      <div className={cn("shrink-0 border-t border-border/60 p-3 space-y-2", collapsed && "px-2")}>
        {!collapsed ? (
          <div className="rounded-xl border border-border/60 bg-secondary/40 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary text-xs font-bold">
                  {profile.name.charAt(0).toUpperCase() || "U"}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{profile.name || "User"}</div>
                  <div className="text-[10px] text-muted-foreground">Level {levelInfo.level} · {levelInfo.title}</div>
                </div>
              </div>
              <Sparkles strokeWidth={2} className="h-4 w-4 text-warning shrink-0" />
            </div>
            <ProgressBar value={levelInfo.progress * 100} className="mt-3 h-1.5" />
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>{totalXP.toLocaleString()} XP</span>
              <span>{Math.max(0, levelInfo.xpForNext - totalXP)} to next</span>
            </div>
          </div>
        ) : (
          <div className="flex justify-center" title={`Level ${levelInfo.level} · ${totalXP} XP`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary text-xs font-bold">
              {levelInfo.level}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            title={`Theme: ${THEME_META[theme]?.label ?? "Dark"} (click to change)`}
            aria-label={`Switch theme, currently ${THEME_META[theme]?.label ?? "Dark"}`}
            className={cn(
              "flex flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors",
              collapsed && "justify-center px-0"
            )}
          >
            <ThemeIcon strokeWidth={2} className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{THEME_META[theme]?.label ?? "Dark"} theme</span>}
          </button>
          {collapsed && onCollapseToggle && (
            <button
              type="button"
              onClick={onCollapseToggle}
              className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Expand sidebar"
            >
              <ChevronRight strokeWidth={2} className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onCollapseToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, mobileOpen, onCloseMobile, onCollapseToggle }) => {
  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          "hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col border-r border-border/70 bg-card/60 backdrop-blur-xl transition-[width] duration-300 ease-out",
          collapsed ? "w-[76px]" : "w-[268px]"
        )}
      >
        <SidebarContent collapsed={collapsed} onCollapseToggle={onCollapseToggle} />
      </aside>

      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] border-r border-border bg-card shadow-2xl transition-transform duration-300 ease-out lg:hidden flex flex-col",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
      >
        <button
          type="button"
          onClick={onCloseMobile}
          className="absolute right-3 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Close navigation"
        >
          <X strokeWidth={2} className="h-5 w-5" />
        </button>
        <SidebarContent collapsed={false} onNavigate={onCloseMobile} />
      </aside>
    </>
  );
};

export const SidebarTrigger: React.FC<{ onClick?: () => void; className?: string }> = ({ onClick, className }) => (
  <Button
    variant="ghost"
    size="sm"
    onClick={onClick}
    className={cn("h-9 w-9 p-0 lg:hidden", className)}
    aria-label="Open navigation"
  >
    <Menu strokeWidth={2} className="h-5 w-5" />
  </Button>
);
