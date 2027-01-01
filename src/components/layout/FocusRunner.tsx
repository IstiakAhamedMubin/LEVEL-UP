import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Timer } from "lucide-react";
import { useFocusClock } from "@/hooks/useFocusClock";
import { useFocusTimer } from "@/stores/focusStore";
import { useAppStore } from "@/stores/appStore";
import { toast } from "@/components/ui/toast";

/** Finishes the session from any page and shows a pill while one is active. */
export function FocusRunner() {
  const { state, remaining, sessionId, duration } = useFocusClock();
  const { pathname } = useLocation();

  React.useEffect(() => {
    if (state !== "running" || remaining > 0) return;
    useFocusTimer.setState({ state: "completed" });
    if (sessionId) useAppStore.getState().endFocusSession(sessionId, duration);
    toast({ title: "Focus session complete", description: `${duration} minutes logged.`, type: "success" });
  }, [state, remaining, sessionId, duration]);

  const clock = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
  React.useEffect(() => {
    document.title = state === "running" ? `${clock} · Focus` : "LEVEL UP";
  }, [state, clock]);

  const show = (state === "running" || state === "paused") && pathname !== "/focus";
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="fixed bottom-20 right-4 z-40 lg:bottom-6">
          <Link to="/focus" className="flex items-center gap-2 rounded-full border border-primary/40 bg-card px-4 py-2.5 text-sm font-semibold tabular-nums shadow-lg">
            <Timer className="h-4 w-4 text-primary" /> {clock} {state === "paused" && <span className="text-muted-foreground">Paused</span>}
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
