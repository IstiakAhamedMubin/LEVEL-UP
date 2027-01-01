import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, ListTodo, CalendarClock, Repeat, Timer } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/tasks", label: "Tasks", icon: ListTodo },
  { to: "/planner", label: "Planner", icon: CalendarClock },
  { to: "/habits", label: "Habits", icon: Repeat },
  { to: "/focus", label: "Focus", icon: Timer },
];

export function MobileNav() {
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cn("relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium", isActive ? "text-primary" : "text-muted-foreground")}>
          {({ isActive }) => (
            <>
              {isActive && <motion.span layoutId="mobile-nav" className="absolute top-0 h-0.5 w-8 rounded-full bg-primary" />}
              <Icon className="h-5 w-5" /> {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
