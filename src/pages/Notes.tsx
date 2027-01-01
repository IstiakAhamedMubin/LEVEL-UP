import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Plus,
  Search,
  Trash2,
  Pin,
  FileText,
  ChevronLeft,
  ChevronRight,
  Pencil,
  X,
  NotebookPen,
  Sparkles,
  Save,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useAppStore } from "@/stores/appStore";
import type { DailyReflection, Note } from "@/types";
import {
  toDateKey,
  today,
  addDaysKey,
  formatDateKey,
  daysUntilKey,
  cn,
} from "@/lib/utils";

type ReflectionField = "q1" | "q2" | "q3" | "q4" | "q5" | "q6";

const REFLECTION_PROMPTS: Array<{ key: ReflectionField; label: string; placeholder: string }> = [
  { key: "q1", label: "What did I accomplish today?", placeholder: "Wins, big or small…" },
  { key: "q2", label: "What went wrong?", placeholder: "Obstacles or setbacks…" },
  { key: "q3", label: "What distracted me?", placeholder: "People, apps, habits…" },
  { key: "q4", label: "What did I learn?", placeholder: "Insights or lessons…" },
  { key: "q5", label: "What can I improve tomorrow?", placeholder: "One concrete change…" },
  { key: "q6", label: "What am I grateful for?", placeholder: "Three things…" },
];

interface NoteFormState {
  title: string;
  content: string;
  tags: string;
  pinned: boolean;
}

const EMPTY_FORM: NoteFormState = { title: "", content: "", tags: "", pinned: false };

export const NotesPage: React.FC = () => {
  const { notes, addNote, updateNote, deleteNote, togglePinNote, upsertReflection, getReflectionForDate } = useAppStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [formState, setFormState] = React.useState<NoteFormState>(EMPTY_FORM);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [activeTag, setActiveTag] = React.useState<string | null>(null);
  const [reflectionDate, setReflectionDate] = React.useState<string>(() => toDateKey(today()));
  const todayKey = toDateKey(today());

  const openCreate = () => {
    setEditId(null);
    setFormState(EMPTY_FORM);
    setFormError(null);
    setOpen(true);
  };

  const openEdit = React.useCallback(
    (noteId: string) => {
      const n = notes.find((x) => x.id === noteId);
      if (!n) return;
      setEditId(noteId);
      setFormState({ title: n.title, content: n.content, tags: n.tags.join(", "), pinned: n.pinned });
      setFormError(null);
      setOpen(true);
    },
    [notes]
  );

  // Deep link: /notes?note=<id>
  React.useEffect(() => {
    const noteParam = searchParams.get("note");
    if (noteParam) {
      if (notes.some((n) => n.id === noteParam)) openEdit(noteParam);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const closeDialog = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setEditId(null);
      setFormError(null);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const title = formState.title.trim();
    const content = formState.content.trim();
    if (!title) {
      setFormError("Give your note a title.");
      return;
    }
    if (!content) {
      setFormError("Write something in the note content.");
      return;
    }
    const input = {
      title,
      content,
      tags: formState.tags
        .split(",")
        .map((t) => t.trim().replace(/^#/, ""))
        .filter(Boolean),
      pinned: formState.pinned,
    };
    if (editId) {
      updateNote(editId, input);
      toast({ title: "Note updated", description: `"${title}" has been saved.`, type: "success" });
    } else {
      addNote(input);
      toast({ title: "Note created", description: `"${title}" added to your notes.`, type: "success" });
    }
    setEditId(null);
    setOpen(false);
  };

  const allTags = React.useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [notes]);

  const filteredNotes = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (activeTag && !n.tags.includes(activeTag)) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (a.pinned === b.pinned ? b.updatedAt.localeCompare(a.updatedAt) : a.pinned ? -1 : 1));
  }, [notes, search, activeTag]);

  const reflection = getReflectionForDate(reflectionDate);
  const canGoNext = reflectionDate < todayKey;
  const reflectionHasContent = !!reflection && REFLECTION_PROMPTS.some((p) => (reflection[p.key] ?? "").trim().length > 0);
  const reflectionFilled = reflection
    ? REFLECTION_PROMPTS.filter((p) => (reflection[p.key] ?? "").trim().length > 0).length
    : 0;

  const saveReflection = (field: ReflectionField, value: string) => {
    upsertReflection({ date: reflectionDate, [field]: value } as Partial<DailyReflection> & { date: string });
  };

  const notePendingDelete = deleteId ? notes.find((n) => n.id === deleteId) : null;

  const reflectionIsToday = reflectionDate === todayKey;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-heading">Notes &amp; Journal</h1>
          <p className="mt-1 text-sm text-muted-foreground">Capture thoughts, ideas and reflect on your day.</p>
        </div>
        <Button onClick={openCreate} className="gap-2 self-start sm:self-auto">
          <Plus strokeWidth={2} className="h-4 w-4" /> New note
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Notes column */}
        <div className="space-y-4 xl:col-span-8">
          <Card className="p-4">
            <div className="relative">
              <Search strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search notes by title, content or tag…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-9"
                aria-label="Search notes"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X strokeWidth={2} className="h-4 w-4" />
                </button>
              )}
            </div>
            {allTags.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                    activeTag === null ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
                  )}
                >
                  All notes
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                      activeTag === tag ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
                    )}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {filteredNotes.length === 0 ? (
            <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
                {notes.length === 0 ? <NotebookPen strokeWidth={1.75} className="h-7 w-7" /> : <Search strokeWidth={1.75} className="h-7 w-7" />}
              </div>
              <h3 className="text-base font-semibold">{notes.length === 0 ? "No notes yet" : "No notes match your search"}</h3>
              <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                {notes.length === 0
                  ? "Capture ideas, meeting notes, learning summaries or journal entries — everything stays on this device."
                  : "Try another keyword or clear the active tag filter."}
              </p>
              {notes.length === 0 ? (
                <Button onClick={openCreate} className="mt-5 gap-2">
                  <Plus strokeWidth={2} className="h-4 w-4" /> Write your first note
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="mt-5"
                  onClick={() => {
                    setSearch("");
                    setActiveTag(null);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </Card>
          ) : (
            <motion.div layout className="grid gap-4 sm:grid-cols-2">
              {filteredNotes.map((n) => (
                <NoteCard
                  key={n.id}
                  note={n}
                  onEdit={() => openEdit(n.id)}
                  onDelete={() => setDeleteId(n.id)}
                  onTogglePin={() => {
                    togglePinNote(n.id);
                    toast({
                      title: n.pinned ? "Note unpinned" : "Note pinned",
                      description: `"${n.title}" ${n.pinned ? "moved out of" : "moved to"} the top.`,
                      type: "info",
                    });
                  }}
                />
              ))}
            </motion.div>
          )}
        </div>

        {/* Reflection column */}
        <div className="xl:col-span-4">
          <Card className="sticky top-24 overflow-hidden">
            <CardHeader className="border-b border-border/60 pb-4">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen strokeWidth={2} className="h-4 w-4 text-primary" /> Daily reflection
                </CardTitle>
                <Badge variant="secondary" className="rounded-full text-[10px]">
                  {reflectionFilled}/{REFLECTION_PROMPTS.length}
                </Badge>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => setReflectionDate(addDaysKey(reflectionDate, -1))}
                    aria-label="Previous day"
                  >
                    <ChevronLeft strokeWidth={2} className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => setReflectionDate(addDaysKey(reflectionDate, 1))}
                    disabled={!canGoNext}
                    aria-label="Next day"
                  >
                    <ChevronRight strokeWidth={2} className="h-4 w-4" />
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={() => setReflectionDate(todayKey)}
                  className="text-center"
                  title="Jump to today"
                >
                  <span className="block text-sm font-semibold leading-tight">
                    {reflectionIsToday
                      ? "Today"
                      : daysUntilKey(reflectionDate) === -1
                        ? "Yesterday"
                        : formatDateKey(reflectionDate, "EEEE")}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">{formatDateKey(reflectionDate, "MMM d, yyyy")}</span>
                </button>
                {!reflectionIsToday ? (
                  <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setReflectionDate(todayKey)}>
                    Today
                  </Button>
                ) : (
                  <span className="w-[52px]" aria-hidden />
                )}
              </div>
            </CardHeader>
            <CardContent className="max-h-[calc(100vh-19rem)] space-y-4 overflow-y-auto p-4">
              {REFLECTION_PROMPTS.map((p) => {
                const value = reflection?.[p.key] ?? "";
                const filled = value.trim().length > 0;
                return (
                  <div key={p.key} className="space-y-1.5">
                    <label htmlFor={`reflection-${p.key}`} className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      {filled && <Sparkles strokeWidth={2} className="h-3 w-3 shrink-0 text-success" />}
                      {p.label}
                    </label>
                    <Textarea
                      id={`reflection-${p.key}`}
                      value={value}
                      onChange={(e) => saveReflection(p.key, e.target.value)}
                      rows={2}
                      placeholder={p.placeholder}
                      className="min-h-[60px] resize-y bg-background/60 text-[13px] leading-relaxed"
                    />
                  </div>
                );
              })}
            </CardContent>
            <div className="border-t border-border/60 bg-secondary/30 px-4 py-2.5 text-[11px] text-muted-foreground">
              {reflectionHasContent ? (
                <span className="flex items-center gap-1.5 text-success">
                  <Save strokeWidth={2} className="h-3 w-3" /> Saved automatically on this device
                </span>
              ) : (
                "Reflections are saved automatically as you type."
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Create / edit dialog */}
      <Dialog
        open={open}
        onOpenChange={closeDialog}
        title={editId ? "Edit note" : "New note"}
        description={editId ? "Update your note, tags or pin status." : "Capture a thought, idea or summary."}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="note-title" className="field-label">Title</label>
            <Input
              id="note-title"
              value={formState.title}
              onChange={(e) => {
                setFormState((s) => ({ ...s, title: e.target.value }));
                setFormError(null);
              }}
              placeholder="e.g. Week 3 — dynamic programming recap"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="note-content" className="field-label">Content</label>
            <Textarea
              id="note-content"
              rows={7}
              value={formState.content}
              onChange={(e) => {
                setFormState((s) => ({ ...s, content: e.target.value }));
                setFormError(null);
              }}
              placeholder="Write freely…"
              className="min-h-[160px] resize-y leading-relaxed"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="note-tags" className="field-label">Tags (comma-separated)</label>
              <Input
                id="note-tags"
                value={formState.tags}
                onChange={(e) => setFormState((s) => ({ ...s, tags: e.target.value }))}
                placeholder="work, ideas, dsa"
              />
            </div>
            <div className="space-y-1.5">
              <span className="field-label">Options</span>
              <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-3.5 text-sm">
                <input
                  type="checkbox"
                  checked={formState.pinned}
                  onChange={(e) => setFormState((s) => ({ ...s, pinned: e.target.checked }))}
                  className="h-4 w-4 accent-[hsl(var(--primary))]"
                />
                Pin this note to the top
              </label>
            </div>
          </div>
          {formError && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{formError}</p>
          )}
          <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
            <Button type="button" variant="outline" onClick={() => closeDialog(false)}>Cancel</Button>
            <Button type="submit">{editId ? "Save changes" : "Save note"}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete note"
        description={notePendingDelete ? `"${notePendingDelete.title}" will be permanently removed.` : ""}
        confirmLabel="Delete note"
        onConfirm={() => {
          if (deleteId) {
            const title = notePendingDelete?.title;
            deleteNote(deleteId);
            toast({ title: "Note deleted", description: title ? `"${title}" was removed.` : undefined, type: "info" });
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};

function NoteCard({
  note: n,
  onEdit,
  onDelete,
  onTogglePin,
}: {
  note: Note;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePin: () => void;
}) {
  return (
    <Card
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elegant",
        n.pinned && "border-warning/30 bg-warning/[0.03]"
      )}
      onClick={onEdit}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", n.pinned ? "bg-warning/15 text-warning" : "bg-secondary text-muted-foreground")}>
            <FileText strokeWidth={2} className="h-4 w-4" />
          </span>
          {n.pinned && (
            <Badge variant="outline" className="border-warning/30 bg-warning/10 text-[10px] text-warning">
              <Pin strokeWidth={2} className="mr-1 h-2.5 w-2.5" /> Pinned
            </Badge>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin();
            }}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-accent",
              n.pinned ? "text-warning" : "text-muted-foreground hover:text-foreground"
            )}
            aria-label={n.pinned ? `Unpin "${n.title}"` : `Pin "${n.title}"`}
            aria-pressed={n.pinned}
            title={n.pinned ? "Unpin note" : "Pin note"}
          >
            <Pin strokeWidth={2} className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={`Edit "${n.title}"`}
            title="Edit note"
          >
            <Pencil strokeWidth={2} className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Delete "${n.title}"`}
            title="Delete note"
          >
            <Trash2 strokeWidth={2} className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <h3 className="mt-3 line-clamp-1 text-[15px] font-semibold">{n.title}</h3>
      <p className="mt-1.5 line-clamp-4 flex-1 whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">{n.content}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {n.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="rounded-md border border-border/60 bg-secondary/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              #{tag}
            </span>
          ))}
          {n.tags.length > 4 && <span className="text-[10px] text-muted-foreground">+{n.tags.length - 4}</span>}
        </div>
        <span className="text-[10px] text-muted-foreground">
          Updated {formatDateKey(toDateKey(new Date(n.updatedAt)), "MMM d, yyyy")}
        </span>
      </div>
    </Card>
  );
}
