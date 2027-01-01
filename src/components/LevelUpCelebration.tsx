import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/stores/appStore";

const KEY = "levelup_seen_level";

export function LevelUpCelebration() {
  const { level, title } = useAppStore((s) => s.levelInfo);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const seen = Number(localStorage.getItem(KEY));
    if (seen && level > seen) setOpen(true);
    localStorage.setItem(KEY, String(level));
  }, [level]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Level up" onKeyDown={(e) => e.key === "Escape" && setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-6">
          <motion.div initial={{ scale: 0.8, y: 24 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", damping: 16 }} className="w-full max-w-xs rounded-2xl border border-primary/50 bg-card p-8 text-center">
            <motion.div initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ delay: 0.15, type: "spring" }} className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 border-primary text-4xl font-bold">{level}</motion.div>
            <h2 className="mt-5 text-2xl font-bold">Level up</h2>
            <p className="mt-1 text-sm text-muted-foreground">You are now level {level}: {title}.</p>
            <Button autoFocus className="mt-6 w-full" onClick={() => setOpen(false)}>Keep going</Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
