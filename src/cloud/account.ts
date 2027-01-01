import { STORAGE_KEY } from "@/types";
import { useFocusTimer } from "@/stores/focusStore";
import { OWNER_KEY, baseKey } from "./sync";

const cacheKey = (uid: string) => `levelup_cache:${uid}`;
const LEGACY = "levelup_legacy_data";
const BACKUP = "levelup_pre_cloud_backup";

const hasContent = (raw: string) => {
  const d = JSON.parse(raw);
  return ["tasks", "goals", "habits", "notes", "focusSessions", "reflections", "xpTransactions"].some((k) => d[k]?.length);
};

/** Swaps the on-device data so accounts never see each other's records. */
export function switchOwner(uid: string | null) {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner === uid) return;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (owner) {
    if (raw) localStorage.setItem(cacheKey(owner), raw);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(OWNER_KEY);
    localStorage.removeItem("levelup_seen_level");
    useFocusTimer.setState({ state: "idle", sessionId: null, linkedTaskId: null, startedAt: null, elapsedWhenPaused: 0 });
  } else if (raw && hasContent(raw)) {
    // Data from before accounts existed: keep a permanent copy, then ask who it belongs to.
    if (!localStorage.getItem(BACKUP)) localStorage.setItem(BACKUP, raw);
    localStorage.setItem(LEGACY, raw);
    localStorage.removeItem(STORAGE_KEY);
  }
  if (!uid) return;
  const cached = localStorage.getItem(cacheKey(uid));
  if (cached) localStorage.setItem(STORAGE_KEY, cached);
  localStorage.setItem(OWNER_KEY, uid);
}

export const canImportLegacy = (uid: string) => !!localStorage.getItem(LEGACY) && !localStorage.getItem(baseKey(uid));

export function importLegacy() {
  const raw = localStorage.getItem(LEGACY);
  if (!raw) return;
  localStorage.setItem(STORAGE_KEY, raw);
  localStorage.removeItem(LEGACY);
}
