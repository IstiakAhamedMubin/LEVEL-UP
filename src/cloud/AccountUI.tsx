import * as React from "react";
import { Cloud, CloudOff, RefreshCw, TriangleAlert, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "./supabase";
import { syncNow, useSyncStatus, OWNER_KEY } from "./sync";

const LABEL = { syncing: "Syncing…", synced: "Synced", offline: "Offline, saved on this device", error: "Sync failed" };
const ICON = { syncing: RefreshCw, synced: Cloud, offline: CloudOff, error: TriangleAlert };
const sync = () => { const uid = localStorage.getItem(OWNER_KEY); if (uid && supabase) return syncNow(uid, supabase); };

export function SyncBadge() {
  const { state, error } = useSyncStatus();
  if (!supabase) return null;
  const Icon = ICON[state];
  return (
    <button type="button" onClick={sync} title={error ?? `${LABEL[state]}. Click to sync now.`} aria-label={LABEL[state]} className={`shrink-0 p-2 ${state === "error" ? "text-destructive" : "text-muted-foreground"}`}>
      <Icon className={`h-4 w-4 ${state === "syncing" ? "animate-spin" : ""}`} />
    </button>
  );
}

export function AccountCard() {
  const { state, at, error } = useSyncStatus();
  const [email, setEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { supabase?.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? "")); }, []);
  if (!supabase) return null;

  const logout = async () => {
    setBusy(true);
    await sync(); // unsynced changes also stay cached on this device
    await supabase!.auth.signOut({ scope: "local" });
  };

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">Account and sync</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="truncate text-sm font-medium">{email}</p>
        <p className="text-sm text-muted-foreground" aria-live="polite">{LABEL[state]}{at ? `. Last synced ${new Date(at).toLocaleTimeString()}` : ""}{error ? `. ${error}` : ""}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={sync}>Sync now</Button>
          <Button variant="outline" className="gap-2" onClick={logout} disabled={busy}><LogOut className="h-4 w-4" /> Log out</Button>
        </div>
      </CardContent>
    </Card>
  );
}
