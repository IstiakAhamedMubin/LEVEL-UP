import * as React from "react";
import { Sidebar } from "./Sidebar";
import { LevelUpCelebration } from "@/components/LevelUpCelebration";
import { MobileNav } from "./MobileNav";
import { FocusRunner } from "./FocusRunner";
import { TopNav } from "./TopNav";
import { GlobalSearch } from "@/components/GlobalSearch";
import { ToastProvider } from "@/components/ui/toast";
import { useReminders } from "@/hooks/useReminders";
import { cn } from "@/lib/utils";

const COLLAPSE_KEY = "levelup_sidebar_collapsed";

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [searchOpen, setSearchOpen] = React.useState(false);

  useReminders();

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  // Close the mobile drawer when the viewport grows to desktop size.
  React.useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const handler = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  return (
    <ToastProvider>
      <div className="relative min-h-screen bg-background">

        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          onCollapseToggle={toggleCollapsed}
        />

        <div
          className={cn(
            "relative z-10 flex min-h-screen flex-col transition-[padding] duration-300 ease-out",
            collapsed ? "lg:pl-[76px]" : "lg:pl-[268px]"
          )}
        >
          <TopNav onOpenMobileNav={() => setMobileOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
          <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-6 pb-28 md:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>

        <MobileNav />
        <FocusRunner />
        <LevelUpCelebration />
        <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
      </div>
    </ToastProvider>
  );
};
