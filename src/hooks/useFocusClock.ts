import * as React from "react";
import { useFocusTimer, remainingSeconds } from "@/stores/focusStore";

export function useFocusClock() {
  const timer = useFocusTimer();
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    if (timer.state !== "running") return;
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timer.state]);
  return { ...timer, remaining: remainingSeconds(timer) };
}
