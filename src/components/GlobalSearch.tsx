import * as React from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  CheckCircle,
  Target,
  Flame,
  FileText,
  Plus,
  Clock,
  CornerDownLeft,
  ArrowUpDown,
  Command,
  X,
} from "lucide-react";
import { useAppStore } from "@/stores/appStore";
import { cn } from "@/lib/utils";

interface SearchResult {
  id: string;
  group: string;
  label: string;
  sublabel?: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  iconClass: string;
  onSelect: () => void;
}

interface GlobalSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const GlobalSearch: React.FC<GlobalSearchProps> = ({ open, onOpenChange }) => {
  const navigate = useNavigate();
  const { tasks, goals, habits, notes } = useAppStore();
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  // Global keyboard shortcut: Cmd/Ctrl + K
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onOpenChange]);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const go = React.useCallback(
    (path: string) => {
      onOpenChange(false);
      navigate(path);
    },
    [navigate, onOpenChange]
  );

  const results = React.useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchResult[] = [];

    const actions: SearchResult[] = [
      { id: "action-new-task", group: "Quick actions", label: "Create a new task", sublabel: "Opens the task form", icon: Plus, iconClass: "text-primary bg-primary/10", onSelect: () => go("/tasks?new=1") },
      { id: "action-focus", group: "Quick actions", label: "Start a focus session", sublabel: "Deep work timer", icon: Clock, iconClass: "text-success bg-success/10", onSelect: () => go("/focus") },
      { id: "action-new-goal", group: "Quick actions", label: "Create a new goal", sublabel: "Track a long-term outcome", icon: Target, iconClass: "text-warning bg-warning/10", onSelect: () => go("/goals?new=1") },
      { id: "action-new-habit", group: "Quick actions", label: "Create a new habit", sublabel: "Build daily consistency", icon: Flame, iconClass: "text-destructive bg-destructive/10", onSelect: () => go("/habits?new=1") },
      { id: "action-journal", group: "Quick actions", label: "Open daily journal", sublabel: "Reflect on your day", icon: FileText, iconClass: "text-muted-foreground bg-secondary", onSelect: () => go("/notes") },
    ];

    if (!q) {
      out.push(...actions);
      return out;
    }

    actions
      .filter((a) => a.label.toLowerCase().includes(q) || (a.sublabel ?? "").toLowerCase().includes(q))
      .forEach((a) => out.push(a));

    tasks
      .filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
      .slice(0, 6)
      .forEach((t) => {
        const done = t.status === "Completed";
        out.push({
          id: `task-${t.id}`,
          group: "Tasks",
          label: t.title,
          sublabel: `${t.category} · ${t.date}${t.startTime ? ` · ${t.startTime}` : ""}`,
          icon: CheckCircle,
          iconClass: done ? "text-success bg-success/10" : "text-primary bg-primary/10",
          onSelect: () => go(`/tasks?edit=${t.id}`),
        });
      });

    goals
      .filter((g) => g.title.toLowerCase().includes(q) || g.description.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((g) => {
        out.push({
          id: `goal-${g.id}`,
          group: "Goals",
          label: g.title,
          sublabel: `${g.status} · ${g.currentProgress}/${g.targetValue}`,
          icon: Target,
          iconClass: "text-warning bg-warning/10",
          onSelect: () => go(`/goals?goal=${g.id}`),
        });
      });

    habits
      .filter((h) => h.name.toLowerCase().includes(q) || h.description.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((h) => {
        out.push({
          id: `habit-${h.id}`,
          group: "Habits",
          label: h.name,
          sublabel: `${h.frequency} habit`,
          icon: Flame,
          iconClass: "text-orange-500 bg-orange-500/10",
          onSelect: () => go("/habits"),
        });
      });

    notes
      .filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q) || n.tags.some((tag) => tag.toLowerCase().includes(q)))
      .slice(0, 4)
      .forEach((n) => {
        out.push({
          id: `note-${n.id}`,
          group: "Notes",
          label: n.title || "Untitled note",
          sublabel: n.content.slice(0, 70) || "No content",
          icon: FileText,
          iconClass: "text-sky-500 bg-sky-500/10",
          onSelect: () => go(`/notes?note=${n.id}`),
        });
      });

    return out;
  }, [query, tasks, goals, habits, notes, go]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  React.useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[activeIndex];
      if (item) item.onSelect();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onOpenChange(false);
    }
  };

  let lastGroup = "";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh] sm:pt-[16vh]"
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => onOpenChange(false)} />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Global search"
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-border/60 px-4">
              <Search strokeWidth={2} className="h-4.5 w-4.5 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks, goals, habits, notes…"
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
                aria-label="Search"
              />
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label="Close search"
              >
                <X strokeWidth={2} className="h-4 w-4" />
              </button>
            </div>

            <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                    <Search strokeWidth={2} className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium">No results for “{query}”</p>
                  <p className="mt-1 text-xs text-muted-foreground">Try a different keyword, or create a new task instead.</p>
                </div>
              ) : (
                results.map((r, i) => {
                  const showGroup = r.group !== lastGroup;
                  lastGroup = r.group;
                  const Icon = r.icon;
                  return (
                    <React.Fragment key={r.id}>
                      {showGroup && (
                        <div className="px-3 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                          {r.group}
                        </div>
                      )}
                      <button
                        type="button"
                        data-index={i}
                        onMouseEnter={() => setActiveIndex(i)}
                        onClick={r.onSelect}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                          i === activeIndex ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50"
                        )}
                      >
                        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", r.iconClass)}>
                          <Icon strokeWidth={2} className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{r.label}</span>
                          {r.sublabel && <span className="block truncate text-xs text-muted-foreground">{r.sublabel}</span>}
                        </span>
                        {i === activeIndex && <CornerDownLeft strokeWidth={2} className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border/60 bg-secondary/30 px-4 py-2.5 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <ArrowUpDown strokeWidth={2} className="h-3 w-3" /> Navigate
                </span>
                <span className="flex items-center gap-1">
                  <CornerDownLeft strokeWidth={2} className="h-3 w-3" /> Open
                </span>
                <span className="hidden sm:flex items-center gap-1">
                  <Command strokeWidth={2} className="h-3 w-3" />K to toggle
                </span>
              </div>
              <span>Esc to close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
