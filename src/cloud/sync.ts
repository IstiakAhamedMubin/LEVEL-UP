import type { SupabaseClient } from "@supabase/supabase-js";
import { create } from "zustand";
import { loadData, saveData } from "@/lib/storage";
import { useAppStore } from "@/stores/appStore";
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, STORAGE_KEY, type StorageData } from "@/types";

const TABLES = {
  tasks: "tasks", goals: "goals", habits: "habits", habitCompletions: "habit_completions",
  focusSessions: "focus_sessions", achievements: "achievements", xpTransactions: "xp_transactions",
  notifications: "notifications", notes: "notes", reflections: "reflections", settings: "settings", profile: "profiles",
} as const;
type Collection = keyof typeof TABLES;
type Rec = Record<string, any>;

export const baseKey = (uid: string) => `levelup_base:${uid}`;
export const OWNER_KEY = "levelup_owner";

export const useSyncStatus = create<{ state: "syncing" | "synced" | "offline" | "error"; at?: number; error?: string }>(() => ({ state: "syncing" }));

/** Key-order independent, because Postgres jsonb reorders object keys. */
const stable = (v: any): string =>
  Array.isArray(v) ? `[${v.map(stable).join()}]`
  : v && typeof v === "object" ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join()}}`
  : JSON.stringify(v) ?? "null";
const hash = (v: unknown) => {
  const s = stable(v);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
  return `${s.length}:${h >>> 0}`;
};

/** Natural keys stop two offline devices creating duplicates. */
const idOf = (c: Collection, r: Rec): string => {
  if (c === "settings" || c === "profile") return "me";
  if (c === "achievements") return r.achievementId;
  if (c === "habitCompletions") return `${r.habitId}:${r.date}`;
  if (c === "xpTransactions" && /^(task:complete|quest):/.test(r.reason)) return r.reason;
  return r.id ?? r.date;
};

const flatten = (data: StorageData) => {
  const out = new Map<string, Rec>();
  for (const c of Object.keys(TABLES) as Collection[]) {
    const value = data[c] as unknown;
    for (const r of (Array.isArray(value) ? value : [value]) as Rec[]) out.set(`${c}/${idOf(c, r)}`, r);
  }
  return out;
};

const isPristine = (k: string, r?: Rec) =>
  !r ||
  (k === "settings/me" && stable(r) === stable(DEFAULT_SETTINGS)) ||
  (k === "profile/me" && r.name === DEFAULT_PROFILE.name && r.bio === DEFAULT_PROFILE.bio);

/** Three-way merge: unsynced local edits win, otherwise the server's version does. */
export async function syncOnce(uid: string, db: SupabaseClient, isCurrent: () => boolean = () => true) {
  const remote = new Map<string, { data: Rec; deleted: boolean }>();
  await Promise.all(
    (Object.keys(TABLES) as Collection[]).map(async (c) => {
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from(TABLES[c]).select("id,data,deleted").eq("user_id", uid).order("id").range(from, from + 999);
        if (error) throw error;
        for (const row of data) remote.set(`${c}/${row.id}`, row as any);
        if (data.length < 1000) break;
      }
    })
  );
  if (!isCurrent()) return;

  // No awaits from here to saving, so edits can't slip between read and write.
  if (localStorage.getItem(STORAGE_KEY) === null) localStorage.removeItem(baseKey(uid));
  const base: Record<string, string> = JSON.parse(localStorage.getItem(baseKey(uid)) ?? "{}");
  const current = loadData();
  const local = flatten(current);
  const server: Record<string, string> = {};
  const merged = new Map(local);
  for (const [k, row] of remote) {
    if (!row.deleted) server[k] = hash(row.data);
    const mine = local.get(k);
    let pending = (mine ? hash(mine) : undefined) !== base[k];
    if (!base[k] && !row.deleted && (k === "settings/me" || k === "profile/me") && isPristine(k, mine)) pending = false;
    if (pending) continue;
    if (row.deleted) merged.delete(k);
    else merged.set(k, row.data);
  }

  const next: any = { version: current.version };
  for (const c of Object.keys(TABLES) as Collection[]) {
    const items = [...merged].filter(([k]) => k.startsWith(`${c}/`)).map(([, r]) => r);
    if (c === "notifications" || c === "notes") items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    next[c] = c === "settings" || c === "profile" ? items[0] : items;
  }
  localStorage.setItem(baseKey(uid), JSON.stringify(server));
  if (stable(next) !== stable(current)) {
    saveData(next, { silent: true });
    const { version: _version, ...slices } = next as StorageData;
    useAppStore.setState(slices);
    useAppStore.getState().recompute();
  }

  for (const c of Object.keys(TABLES) as Collection[]) {
    const rows: { user_id: string; id: string; data: Rec; deleted: boolean }[] = [];
    for (const [k, r] of merged)
      if (k.startsWith(`${c}/`) && hash(r) !== server[k]) rows.push({ user_id: uid, id: k.slice(c.length + 1), data: r, deleted: false });
    for (const k of Object.keys(server))
      if (k.startsWith(`${c}/`) && !merged.has(k)) rows.push({ user_id: uid, id: k.slice(c.length + 1), data: remote.get(k)!.data, deleted: true });
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { error } = await db.from(TABLES[c]).upsert(chunk, { onConflict: "user_id,id" });
      if (error) throw error;
      if (!isCurrent()) return;
      for (const row of chunk) {
        if (row.deleted) delete server[`${c}/${row.id}`];
        else server[`${c}/${row.id}`] = hash(row.data);
      }
      localStorage.setItem(baseKey(uid), JSON.stringify(server));
    }
  }
}

let running: Promise<void> | null = null;
let again = false;

export function syncNow(uid: string, db: SupabaseClient): Promise<void> {
  if (running) { again = true; return running; }
  const isCurrent = () => localStorage.getItem(OWNER_KEY) === uid;
  running = (async () => {
    useSyncStatus.setState({ state: "syncing", error: undefined });
    try {
      do { again = false; await syncOnce(uid, db, isCurrent); } while (again && isCurrent());
      useSyncStatus.setState({ state: "synced", at: Date.now() });
    } catch (e: any) {
      useSyncStatus.setState(navigator.onLine ? { state: "error", error: e?.message ?? String(e) } : { state: "offline" });
    } finally {
      running = null;
    }
  })();
  return running;
}

export function startSync(uid: string, db: SupabaseClient) {
  let timer = 0;
  const run = () => void syncNow(uid, db);
  const changed = () => { clearTimeout(timer); timer = window.setTimeout(run, 1500); };
  const visible = () => document.visibilityState === "visible" && run();
  const otherTab = (e: StorageEvent) => {
    if (e.key === OWNER_KEY) window.location.reload();
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    const { version: _version, ...slices } = loadData();
    useAppStore.setState(slices);
    useAppStore.getState().recompute();
  };
  window.addEventListener("levelup-data-change", changed);
  window.addEventListener("online", run);
  window.addEventListener("storage", otherTab);
  document.addEventListener("visibilitychange", visible);
  const poll = window.setInterval(visible, 60_000);
  return () => {
    clearTimeout(timer);
    clearInterval(poll);
    window.removeEventListener("levelup-data-change", changed);
    window.removeEventListener("online", run);
    window.removeEventListener("storage", otherTab);
    document.removeEventListener("visibilitychange", visible);
  };
}
