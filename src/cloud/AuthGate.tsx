import * as React from "react";
import type { Session } from "@supabase/supabase-js";
import { Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "./supabase";
import { switchOwner, canImportLegacy, importLegacy } from "./account";
import { startSync, syncNow } from "./sync";

let recovering = false;
supabase?.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY") recovering = true; });

const Shell = ({ children }: { children: React.ReactNode }) => (
  <main className="flex min-h-screen items-center justify-center bg-background p-6">
    <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-7">
      <p className="flex items-center gap-2 text-lg font-bold"><Zap className="h-5 w-5 text-primary" /> LEVEL UP</p>
      {children}
    </div>
  </main>
);
const field = "h-11 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary";

type Mode = "login" | "signup" | "forgot" | "reset";

function AuthForm({ initial, onReset }: { initial: Mode; onReset: () => void }) {
  const [mode, setMode] = React.useState<Mode>(initial);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState<{ text: string; bad?: boolean }>();
  const auth = supabase!.auth;
  const redirectTo = window.location.origin;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote(undefined);
    const { data, error } =
      mode === "login" ? await auth.signInWithPassword({ email, password })
      : mode === "signup" ? await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
      : mode === "forgot" ? await auth.resetPasswordForEmail(email, { redirectTo })
      : await auth.updateUser({ password });
    setBusy(false);
    if (error) return setNote({ text: error.message, bad: true });
    if (mode === "signup" && !(data as { session?: Session }).session) setNote({ text: "Check your email to confirm your account." });
    if (mode === "forgot") setNote({ text: "If that email has an account, a reset link is on its way." });
    if (mode === "reset") onReset();
  };

  const google = async () => {
    const { error } = await auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) setNote({ text: error.message, bad: true });
  };

  const label = { login: "Log in", signup: "Create account", forgot: "Send reset link", reset: "Set new password" }[mode];
  const swap = (m: Mode, text: string) => <button type="button" className="text-primary" onClick={() => { setMode(m); setNote(undefined); }}>{text}</button>;

  return (
    <Shell>
      <h1 className="text-xl font-semibold">{label}</h1>
      <form onSubmit={submit} className="space-y-3">
        {mode !== "reset" && <input className={field} type="email" required autoComplete="email" aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        {mode !== "forgot" && <input className={field} type="password" required minLength={mode === "login" ? undefined : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} aria-label="Password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Please wait…" : label}</Button>
      </form>
      {note && <p role="alert" className={`text-sm ${note.bad ? "text-destructive" : "text-success"}`}>{note.text}</p>}
      {(mode === "login" || mode === "signup") && <Button variant="outline" className="w-full" onClick={google}>Continue with Google</Button>}
      {mode !== "reset" && (
        <div className="flex justify-between gap-3 text-sm">
          {mode === "login" ? <>{swap("signup", "Create account")}{swap("forgot", "Forgot password?")}</> : swap("login", "Back to log in")}
        </div>
      )}
    </Shell>
  );
}

function Workspace({ session, children }: { session: Session; children: React.ReactNode }) {
  const uid = session.user.id;
  const [ask, setAsk] = React.useState(() => { switchOwner(uid); return canImportLegacy(uid); });
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    if (ask) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    // Pull the account's data before the app mounts. Offline falls back to the cache.
    syncNow(uid, supabase!).then(() => {
      if (cancelled) return;
      stop = startSync(uid, supabase!);
      setReady(true);
    });
    return () => { cancelled = true; stop?.(); };
  }, [ask, uid]);

  if (ask)
    return (
      <Shell>
        <h1 className="text-xl font-semibold">Import this device’s progress?</h1>
        <p className="text-sm text-muted-foreground">There is LEVEL UP data saved in this browser. Add it to {session.user.email}? Only do this if it is yours.</p>
        <Button className="w-full" onClick={() => { importLegacy(); setAsk(false); }}>Import my progress</Button>
        <Button variant="outline" className="w-full" onClick={() => setAsk(false)}>Start empty</Button>
      </Shell>
    );
  return ready ? <>{children}</> : <Shell><p className="animate-pulse text-sm text-muted-foreground">Syncing your progress…</p></Shell>;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null | undefined>(undefined);
  const [reset, setReset] = React.useState(false);

  React.useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY" || recovering) setReset(true);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) return <>{children}</>;
  if (session === undefined) return <Shell><p className="animate-pulse text-sm text-muted-foreground">Loading…</p></Shell>;
  if (reset && session) return <AuthForm initial="reset" onReset={() => { recovering = false; setReset(false); }} />;
  if (!session) {
    switchOwner(null);
    return <AuthForm initial="login" onReset={() => {}} />;
  }
  return <Workspace key={session.user.id} session={session}>{children}</Workspace>;
}
