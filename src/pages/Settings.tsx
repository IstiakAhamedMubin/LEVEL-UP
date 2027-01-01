import { AccountCard } from "@/cloud/AccountUI";
import * as React from "react";
import {
  Moon,
  Sun,
  Monitor,
  Download,
  Upload,
  AlertTriangle,
  User,
  Palette,
  Target,
  Bell,
  Database,
  Check,
  Minus,
  Plus,
  FileJson,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Clock,
  CalendarDays,
  HardDrive,
  ListTodo,
  Flag,
  Flame,
  NotebookPen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useAppStore } from "@/stores/appStore";
import { useTheme, ACCENTS, type Theme } from "@/hooks/useTheme";
import { toDateKey, formatDateKey, formatDuration, cn } from "@/lib/utils";

const THEME_OPTIONS: Array<{ value: Theme; label: string; description: string; icon: React.ComponentType<React.SVGProps<SVGSVGElement>> }> = [
  { value: "dark", label: "Dark", description: "Low-light, high contrast", icon: Moon },
  { value: "light", label: "Light", description: "Bright and crisp", icon: Sun },
  { value: "system", label: "System", description: "Match device setting", icon: Monitor },
];

export const SettingsPage: React.FC = () => {
  const {
    profile,
    settings,
    tasks,
    goals,
    habits,
    notes,
    totalXP,
    levelInfo,
    updateProfile,
    updateSettings,
    exportBackup,
    importBackup,
    seedDemoData,
    resetData,
  } = useAppStore();
  const { theme, setTheme, accentColor, setAccent } = useTheme();

  const [name, setName] = React.useState(profile.name);
  const [bio, setBio] = React.useState(profile.bio ?? "");
  const [resetOpen, setResetOpen] = React.useState(false);
  const [demoOpen, setDemoOpen] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Keep local profile fields in sync when the store changes (e.g. import/reset).
  React.useEffect(() => {
    setName(profile.name);
    setBio(profile.bio ?? "");
  }, [profile.name, profile.bio]);

  const profileDirty = name.trim() !== profile.name || (bio.trim() ?? "") !== (profile.bio ?? "");

  const saveProfile = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast({ title: "Name is required", description: "Enter a display name before saving.", type: "error" });
      setName(profile.name);
      return;
    }
    updateProfile({ name: trimmedName.slice(0, 60), bio: bio.trim().slice(0, 160) });
    toast({ title: "Profile saved", description: "Your profile details were updated.", type: "success" });
  };

  const handleExport = () => {
    try {
      const json = exportBackup();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `levelup-backup-${toDateKey(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: "Backup exported", description: "Your JSON backup has been downloaded.", type: "success" });
    } catch (err) {
      toast({ title: "Export failed", description: (err as Error).message, type: "error" });
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow importing the same file again
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      importBackup(text);
      toast({ title: "Backup imported", description: `Data restored from "${file.name}".`, type: "success" });
    } catch (err) {
      toast({ title: "Import failed", description: (err as Error).message || "The file is not a valid LEVEL UP backup.", type: "error" });
    } finally {
      setImporting(false);
    }
  };

  const handleBrowserNotifications = async (enabled: boolean) => {
    if (!enabled) {
      updateSettings({ browserNotifications: false });
      return;
    }
    if (typeof Notification === "undefined") {
      toast({ title: "Not supported", description: "This browser does not support desktop notifications.", type: "error" });
      return;
    }
    if (Notification.permission === "granted") {
      updateSettings({ browserNotifications: true });
      toast({ title: "Desktop notifications on", description: "You'll get browser alerts for due reminders.", type: "success" });
      return;
    }
    if (Notification.permission === "denied") {
      toast({
        title: "Notifications blocked",
        description: "Allow notifications for this site in your browser settings, then try again.",
        type: "error",
      });
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        updateSettings({ browserNotifications: true });
        toast({ title: "Desktop notifications on", description: "You'll get browser alerts for due reminders.", type: "success" });
      } else {
        toast({ title: "Permission not granted", description: "Desktop notifications remain off.", type: "info" });
      }
    } catch {
      toast({ title: "Could not request permission", description: "Try enabling notifications from your browser settings.", type: "error" });
    }
  };

  const browserSupported = typeof Notification !== "undefined";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="page-heading">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Personalize LEVEL UP, tune your targets and manage your local data.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Profile */}
        <div className="xl:col-span-12"><AccountCard /></div>
        <Card className="xl:col-span-7">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <User strokeWidth={2} className="h-4 w-4 text-primary" /> Profile
            </CardTitle>
            <CardDescription>How you appear across the app.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-primary text-2xl font-bold text-white shadow-lg shadow-primary/25">
                {(name.trim() || profile.name || "U").charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="profile-name" className="field-label">Display name</label>
                  <Input
                    id="profile-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveProfile()}
                    maxLength={60}
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="profile-bio" className="field-label">Bio</label>
                  <Textarea
                    id="profile-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={2}
                    maxLength={160}
                    placeholder="A short line about what you're working toward"
                    className="min-h-[64px]"
                  />
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles strokeWidth={2} className="h-3.5 w-3.5 text-primary" /> Level {levelInfo.level} · {totalXP.toLocaleString()} XP
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays strokeWidth={2} className="h-3.5 w-3.5" />
                  {profile.createdAt && !isNaN(new Date(profile.createdAt).getTime())
                    ? `Member since ${formatDateKey(toDateKey(new Date(profile.createdAt)), "MMM d, yyyy")}`
                    : "Local profile"}
                </span>
              </div>
              <Button onClick={saveProfile} disabled={!profileDirty} className="gap-2">
                <Check strokeWidth={2} className="h-4 w-4" /> Save profile
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Appearance */}
        <Card className="xl:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Palette strokeWidth={2} className="h-4 w-4 text-primary" /> Appearance
            </CardTitle>
            <CardDescription>Theme and accent color apply instantly and are saved for next time.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <span className="field-label">Theme</span>
              <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setTheme(opt.value);
                        toast({ title: `${opt.label} theme`, description: opt.description, type: "info" });
                      }}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center transition-all",
                        active
                          ? "border-primary bg-primary/10 shadow-sm shadow-primary/20"
                          : "border-border bg-background hover:border-primary/30 hover:bg-accent/50"
                      )}
                    >
                      <Icon strokeWidth={2} className={cn("h-4.5 w-4.5", active ? "text-primary" : "text-muted-foreground")} />
                      <span className={cn("text-xs font-semibold", active ? "text-foreground" : "text-muted-foreground")}>{opt.label}</span>
                      <span className="text-[10px] leading-tight text-muted-foreground">{opt.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="field-label">Accent color</span>
              <div className="mt-2.5 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Accent color">
                {Object.entries(ACCENTS).map(([key, accent]) => {
                  const active = accentColor === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={accent.label}
                      title={accent.label}
                      onClick={() => {
                        setAccent(key);
                        toast({ title: `${accent.label} accent`, description: "Accent color updated.", type: "success" });
                      }}
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-full transition-all",
                        active ? "ring-2 ring-offset-2 ring-offset-card" : "hover:scale-110"
                      )}
                      style={{
                        backgroundColor: accent.swatch,
                        // ring color follows the swatch being selected
                        ...(active ? ({ "--tw-ring-color": accent.swatch } as React.CSSProperties) : {}),
                      }}
                    >
                      {active && <Check strokeWidth={3} className="h-4 w-4 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Selected: <span className="font-medium text-foreground">{ACCENTS[accentColor]?.label ?? "Violet"}</span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Productivity */}
        <Card className="xl:col-span-7">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Target strokeWidth={2} className="h-4 w-4 text-primary" /> Productivity targets
            </CardTitle>
            <CardDescription>These targets drive your daily score on the dashboard.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="target-tasks" className="field-label">Daily task target</label>
                <NumberSetting
                  id="target-tasks"
                  value={settings.dailyTaskTarget}
                  min={1}
                  max={50}
                  step={1}
                  suffix="tasks / day"
                  onCommit={(n) => {
                    updateSettings({ dailyTaskTarget: n });
                    toast({ title: "Daily task target updated", description: `Now ${n} task${n === 1 ? "" : "s"} per day.`, type: "success" });
                  }}
                />
                <p className="text-[11px] text-muted-foreground">Completed tasks needed for full task points (60 of 100).</p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="target-focus" className="field-label">Daily focus target</label>
                <NumberSetting
                  id="target-focus"
                  value={settings.dailyFocusTarget}
                  min={15}
                  max={600}
                  step={15}
                  suffix="minutes / day"
                  onCommit={(n) => {
                    updateSettings({ dailyFocusTarget: n });
                    toast({ title: "Daily focus target updated", description: `Now ${formatDuration(n)} of focus per day.`, type: "success" });
                  }}
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[60, 120, 180, 240].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        updateSettings({ dailyFocusTarget: m });
                        toast({ title: "Daily focus target updated", description: `Now ${formatDuration(m)} of focus per day.`, type: "success" });
                      }}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                        settings.dailyFocusTarget === m
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {formatDuration(m)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-border/60 pt-4">
              <label htmlFor="week-start" className="field-label">Week starts on</label>
              <select
                id="week-start"
                value={settings.weekStart}
                onChange={(e) => {
                  const next = Number(e.target.value) === 0 ? 0 : 1;
                  updateSettings({ weekStart: next });
                  toast({ title: "Week start updated", description: `Weeks now start on ${next === 1 ? "Monday" : "Sunday"}.`, type: "success" });
                }}
                className="field-input w-full sm:w-52"
              >
                <option value={1}>Monday</option>
                <option value={0}>Sunday</option>
              </select>
              <p className="text-[11px] text-muted-foreground">Used by the calendar and weekly planning views.</p>
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="xl:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell strokeWidth={2} className="h-4 w-4 text-primary" /> Notifications
            </CardTitle>
            <CardDescription>Reminders are checked while LEVEL UP is open in a tab.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ToggleRow
              id="toggle-task-reminders"
              label="Task reminders"
              description="Notify when a task reminder time arrives"
              icon={Clock}
              checked={settings.taskReminders}
              onChange={(v) => updateSettings({ taskReminders: v })}
            />
            <ToggleRow
              id="toggle-deadline"
              label="Deadline reminders"
              description="Warn me about tasks due today or overdue"
              icon={AlertTriangle}
              checked={settings.deadlineReminders}
              onChange={(v) => updateSettings({ deadlineReminders: v })}
            />
            <ToggleRow
              id="toggle-achievements"
              label="Achievement notifications"
              description="Notify me when I unlock a badge"
              icon={Sparkles}
              checked={settings.achievementNotifications}
              onChange={(v) => updateSettings({ achievementNotifications: v })}
            />
            <ToggleRow
              id="toggle-browser"
              label="Browser notifications"
              description={browserSupported ? "Also show desktop notifications" : "Not supported in this browser"}
              icon={Monitor}
              checked={settings.browserNotifications && browserSupported}
              disabled={!browserSupported}
              onChange={(v) => void handleBrowserNotifications(v)}
            />
          </CardContent>
        </Card>

        {/* Data management */}
        <Card className="xl:col-span-12">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Database strokeWidth={2} className="h-4 w-4 text-primary" /> Data management
            </CardTitle>
            <CardDescription>Everything is stored locally in this browser (localStorage). Nothing leaves your device.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Data summary */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <DataStat icon={ListTodo} label="Tasks" value={tasks.length} />
              <DataStat icon={Flag} label="Goals" value={goals.length} />
              <DataStat icon={Flame} label="Habits" value={habits.length} />
              <DataStat icon={NotebookPen} label="Notes" value={notes.length} />
              <DataStat icon={ShieldCheck} label="XP" value={totalXP} />
            </div>

            {/* Backup */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-secondary/30 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileJson strokeWidth={2} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">Backup &amp; restore</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Export a JSON file with all your tasks, goals, habits, focus sessions, notes, settings and XP. Import it on any device to restore.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" onClick={handleExport} className="gap-1.5">
                    <Download strokeWidth={2} className="h-4 w-4" /> Export backup
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={importing}
                    className="gap-1.5"
                  >
                    <Upload strokeWidth={2} className="h-4 w-4" /> {importing ? "Importing…" : "Import backup"}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImport}
                    className="hidden"
                    aria-label="Import backup file"
                  />
                </div>
                <p className="mt-2.5 text-[11px] text-muted-foreground">
                  Importing replaces your current data — export a backup first.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-secondary/30 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500">
                    <HardDrive strokeWidth={2} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">Sample data</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Want to explore first? Load a realistic demo workspace with tasks, goals, habits, focus sessions and notes.
                    </p>
                  </div>
                </div>
                <div className="mt-4">
                  <Button size="sm" variant="outline" onClick={() => setDemoOpen(true)} className="gap-1.5">
                    <Sparkles strokeWidth={2} className="h-4 w-4" /> Load demo data
                  </Button>
                </div>
                <p className="mt-2.5 text-[11px] text-muted-foreground">This replaces your current data with sample content.</p>
              </div>
            </div>

            {/* Danger zone */}
            <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                  <AlertTriangle strokeWidth={2} className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-destructive">Reset all data</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Permanently delete every task, goal, habit, note, focus session, badge and XP point. This cannot be undone.
                  </p>
                </div>
              </div>
              <Button variant="destructive" size="sm" onClick={() => setResetOpen(true)} className="shrink-0 gap-1.5 self-start sm:self-auto">
                <RotateCcw strokeWidth={2} className="h-4 w-4" /> Reset everything
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset all data?"
        description="This permanently deletes all tasks, goals, habits, notes, focus sessions, achievements and XP from this browser. Export a backup first if you might need it."
        confirmLabel="Yes, reset everything"
        cancelLabel="Keep my data"
        onConfirm={() => {
          resetData();
          toast({ title: "All data reset", description: "LEVEL UP is back to a clean slate.", type: "info" });
        }}
      />

      <ConfirmDialog
        open={demoOpen}
        onOpenChange={setDemoOpen}
        title="Load demo data?"
        description="Your current tasks, goals, habits, notes and stats will be replaced with a realistic sample workspace. You can reset or import a backup later."
        confirmLabel="Load demo data"
        cancelLabel="Cancel"
        destructive={false}
        onConfirm={() => {
          seedDemoData();
          toast({ title: "Demo data loaded", description: "Explore the sample workspace — reset anytime.", type: "success" });
        }}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */

function ToggleRow({
  id,
  label,
  description,
  icon: Icon,
  checked,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/40 p-3 transition-colors",
        disabled ? "opacity-60" : "hover:bg-accent/40"
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors", checked ? "bg-primary/12 text-primary" : "bg-secondary text-muted-foreground")}>
          <Icon strokeWidth={2} className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p id={id} className="text-sm font-medium leading-tight">{label}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed",
          checked ? "bg-primary" : "bg-secondary-foreground/25"
        )}
      >
        <span
          className={cn(
            "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition-transform duration-200",
            checked ? "translate-x-5" : "translate-x-0"
          )}
        />
      </button>
    </div>
  );
}

function NumberSetting({
  id,
  value,
  min,
  max,
  step,
  suffix,
  onCommit,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = React.useState(String(value));

  React.useEffect(() => {
    setText(String(value));
  }, [value]);

  const clamp = (n: number) => Math.max(min, Math.min(max, n));

  const commit = () => {
    const n = Number(text);
    if (!Number.isFinite(n)) {
      setText(String(value));
      return;
    }
    const next = clamp(Math.round(n));
    setText(String(next));
    if (next !== value) onCommit(next);
  };

  const nudge = (delta: number) => {
    const next = clamp(value + delta);
    setText(String(next));
    if (next !== value) onCommit(next);
  };

  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="sm" className="h-10 w-10 shrink-0 p-0" onClick={() => nudge(-step)} disabled={value <= min} aria-label={`Decrease by ${step}`}>
        <Minus strokeWidth={2} className="h-4 w-4" />
      </Button>
      <div className="relative flex-1">
        <Input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
          className="pr-24 text-center font-semibold tabular-nums"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">{suffix}</span>
      </div>
      <Button type="button" variant="outline" size="sm" className="h-10 w-10 shrink-0 p-0" onClick={() => nudge(step)} disabled={value >= max} aria-label={`Increase by ${step}`}>
        <Plus strokeWidth={2} className="h-4 w-4" />
      </Button>
    </div>
  );
}

function DataStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/40 p-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
        <Icon strokeWidth={2} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-lg font-bold tabular-nums leading-none">{value.toLocaleString()}</p>
        <p className="mt-1 truncate text-[11px] text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
