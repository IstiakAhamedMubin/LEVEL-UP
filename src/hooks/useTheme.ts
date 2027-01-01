import { useCallback, useEffect, useState } from "react";
import { useAppStore } from "@/stores/appStore";

export type Theme = "dark" | "light" | "system";

export const ACCENTS: Record<string, { label: string; swatch: string; dark: string; light: string }> = {
  purple: { label: "Violet", swatch: "#a855f7", dark: "265 85% 62%", light: "265 85% 55%" },
  indigo: { label: "Indigo", swatch: "#6366f1", dark: "243 78% 64%", light: "243 75% 55%" },
  blue: { label: "Blue", swatch: "#60a5fa", dark: "213 94% 64%", light: "213 90% 52%" },
  emerald: { label: "Emerald", swatch: "#10b981", dark: "160 84% 45%", light: "160 84% 36%" },
  rose: { label: "Rose", swatch: "#fb7185", dark: "350 89% 64%", light: "350 80% 52%" },
  amber: { label: "Amber", swatch: "#f59e0b", dark: "38 92% 55%", light: "32 95% 46%" },
};

function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveTheme(t: Theme, prefersDark: boolean): "dark" | "light" {
  if (t === "system") return prefersDark ? "dark" : "light";
  return t;
}

/** Apply the resolved theme + accent color to the document root. */
export function applyThemeToDocument(theme: Theme, accentColor: string, prefersDark = systemPrefersDark()) {
  const resolved = resolveTheme(theme, prefersDark);
  const root = document.documentElement;
  root.classList.toggle("light", resolved === "light");
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;

  const accent = ACCENTS[accentColor] ?? ACCENTS.purple;
  const hsl = resolved === "dark" ? accent.dark : accent.light;
  root.style.setProperty("--primary", hsl);
  root.style.setProperty("--ring", hsl);
  root.style.setProperty("--primary-glow", hsl);
  root.dataset.accent = accentColor in ACCENTS ? accentColor : "purple";
}

export function useTheme() {
  const theme = useAppStore((s) => s.settings.theme);
  const accentColor = useAppStore((s) => s.settings.accentColor);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [prefersDark, setPrefersDark] = useState<boolean>(() => systemPrefersDark());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setPrefersDark(e.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme, accentColor, prefersDark);
  }, [theme, accentColor, prefersDark]);

  const setTheme = useCallback(
    (next: Theme) => {
      updateSettings({ theme: next });
    },
    [updateSettings]
  );

  const toggleTheme = useCallback(() => {
    const order: Theme[] = ["dark", "light", "system"];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    updateSettings({ theme: next });
  }, [theme, updateSettings]);

  const setAccent = useCallback(
    (accent: string) => {
      updateSettings({ accentColor: accent });
    },
    [updateSettings]
  );

  const resolvedTheme: "dark" | "light" = mounted ? resolveTheme(theme, prefersDark) : "dark";

  return { theme, resolvedTheme, setTheme, toggleTheme, accentColor, setAccent, mounted };
}
