import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle, AlertTriangle, Bell, Trophy, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastType = "success" | "error" | "info" | "achievement" | "levelup";

export interface Toast {
  id: string;
  title: string;
  description?: string;
  type: ToastType;
  duration?: number;
  action?: React.ReactNode;
}

const TOAST_LIMIT = 4;
const TOAST_REMOVE_DELAY = 4500;

type ToastState = {
  toasts: Toast[];
};

let state: ToastState = { toasts: [] };
const listeners = new Set<(state: ToastState) => void>();

function emit() {
  listeners.forEach((listener) => listener(state));
}

function subscribe(listener: (state: ToastState) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

function dismiss(id: string) {
  if (!state.toasts.some((t) => t.id === id)) return;
  state = { ...state, toasts: state.toasts.filter((t) => t.id !== id) };
  emit();
}

function toast(props: Omit<Toast, "id">) {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  state = { ...state, toasts: [{ id, ...props }, ...state.toasts].slice(0, TOAST_LIMIT) };
  emit();
  window.setTimeout(() => dismiss(id), props.duration ?? TOAST_REMOVE_DELAY);
  return { id, dismiss: () => dismiss(id) };
}

export function useToast() {
  const toastState = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { toasts: toastState.toasts, toast, dismiss };
}

const typeConfig: Record<ToastType, { icon: React.FC<React.SVGProps<SVGSVGElement>>; iconColor: string; iconBg: string; accent: string }> = {
  success: { icon: CheckCircle, iconColor: "text-success", iconBg: "bg-success/10", accent: "bg-success" },
  error: { icon: AlertTriangle, iconColor: "text-destructive", iconBg: "bg-destructive/10", accent: "bg-destructive" },
  info: { icon: Bell, iconColor: "text-primary", iconBg: "bg-primary/10", accent: "bg-primary" },
  achievement: { icon: Trophy, iconColor: "text-warning", iconBg: "bg-warning/10", accent: "bg-warning" },
  levelup: { icon: Zap, iconColor: "text-primary", iconBg: "bg-primary/10", accent: "bg-primary" },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { toasts } = useToast();

  return (
    <>
      {children}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-3 pointer-events-none max-w-[calc(100vw-2rem)]">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const config = typeConfig[t.type];
            const Icon = config.icon;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ x: 40, opacity: 0, scale: 0.95 }}
                animate={{ x: 0, opacity: 1, scale: 1 }}
                exit={{ x: 40, opacity: 0, scale: 0.95 }}
                transition={{ type: "spring", damping: 26, stiffness: 320 }}
                className="pointer-events-auto relative flex w-[400px] max-w-full gap-3 overflow-hidden rounded-xl border border-border bg-card p-4 pr-10 shadow-2xl"
                role="status"
              >
                <span className={cn("absolute inset-y-0 left-0 w-1", config.accent)} />
                <div className={cn("flex-shrink-0 h-9 w-9 rounded-lg flex items-center justify-center", config.iconBg, config.iconColor)}>
                  <Icon strokeWidth={2} className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <h4 className="text-sm font-semibold text-foreground leading-snug">{t.title}</h4>
                  {t.description && <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{t.description}</p>}
                  {t.action && <div className="mt-2">{t.action}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="absolute right-2.5 top-2.5 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  aria-label="Dismiss notification"
                >
                  <X strokeWidth={2} className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </>
  );
};

export function useToastAction() {
  const fire = React.useCallback(
    (title: string, description?: string, type: ToastType = "info") => {
      toast({ title, description, type });
    },
    []
  );
  return { toast: fire };
}

export { toast };
