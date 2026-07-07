import { useCallback, useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";
const departments = [
  "camera",
  "audio",
  "lighting",
  "graphics",
  "talent",
  "production",
  "stage",
  "other",
];

const sampleNote =
  "Judge Jeanine camera 4 lost tally after first break. Reset at CCU. If it happens again, follow up with camera. Talent wanted the monitor dimmer. Graphics asked for a countdown before cold open.";

async function readJson(response) {
  const body = await response.text();

  if (!body) {
    throw new Error("The API returned an empty response. Make sure the server is running.");
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new Error("The API returned an invalid response. Make sure the server is running on port 3001.");
  }
}

function Field({ label, children }) {
  return (
    <label className="grid gap-2 text-sm font-medium text-slate-300">
      {label}
      {children}
    </label>
  );
}

function Badge({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-800 text-slate-300",
    amber: "bg-amber-400/15 text-amber-300",
    red: "bg-red-400/15 text-red-300",
    green: "bg-emerald-400/15 text-emerald-300",
  };

  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

function CaptureView({ onPublished }) {
  const [rawNote, setRawNote] = useState(sampleNote);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function organizeNote() {
    if (!rawNote.trim()) return;
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/clean-note`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: rawNote }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.error || "Failed to organize note");
      setDraft(data.note);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function publishNote() {
    if (!draft?.title?.trim() || !draft?.summary?.trim()) return;
    setSaving(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/save-note`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawNote, note: draft }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.error || "Failed to publish note");
      setRawNote("");
      setDraft(null);
      onPublished();
    } catch (err) {
      setError(err.message || "Something went wrong while publishing");
    } finally {
      setSaving(false);
    }
  }

  function updateAction(index, field, value) {
    update(
      "actionItems",
      draft.actionItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-2xl shadow-black/10">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">Quick capture</p>
            <h2 className="mt-1 text-xl font-semibold">What happened?</h2>
          </div>
          <Badge>Draft stays private</Badge>
        </div>
        <textarea
          value={rawNote}
          onChange={(event) => setRawNote(event.target.value)}
          className="min-h-44 w-full resize-y rounded-xl border border-slate-700 bg-slate-950 p-4 text-base leading-7 text-slate-100 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/15"
          placeholder="Type the note quickly. Fragments are fine—AI will organize it."
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500">Names and technical facts are preserved; uncertainty is flagged.</p>
          <button
            onClick={organizeNote}
            disabled={loading || !rawNote.trim()}
            className="rounded-xl bg-cyan-400 px-5 py-3 font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Organizing…" : "Organize note"}
          </button>
        </div>
      </section>

      {error && <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-200">{error}</div>}

      {draft && (
        <section className="rounded-2xl border border-cyan-400/30 bg-slate-900 p-5">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">Review before publishing</p>
              <h2 className="mt-1 text-xl font-semibold">AI-organized draft</h2>
            </div>
            <Badge tone="amber">Human confirmation required</Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Headline">
              <input className="form-control" value={draft.title} onChange={(e) => update("title", e.target.value)} />
            </Field>
            <Field label="Show / production">
              <input className="form-control" value={draft.showName} onChange={(e) => update("showName", e.target.value)} placeholder="Not identified" />
            </Field>
            <Field label="Air date">
              <input className="form-control" type="date" value={draft.airDate} onChange={(e) => update("airDate", e.target.value)} />
            </Field>
            <Field label="Type">
              <select className="form-control" value={draft.noteType} onChange={(e) => update("noteType", e.target.value)}>
                {['incident', 'request', 'change', 'reminder', 'general'].map((value) => <option key={value}>{value}</option>)}
              </select>
            </Field>
            <Field label="Priority">
              <select className="form-control" value={draft.priority} onChange={(e) => update("priority", e.target.value)}>
                {['routine', 'important', 'urgent'].map((value) => <option key={value}>{value}</option>)}
              </select>
            </Field>
            <Field label="Departments">
              <div className="flex min-h-11 flex-wrap gap-2 rounded-xl border border-slate-700 bg-slate-950 p-2">
                {departments.map((department) => {
                  const selected = draft.departments.includes(department);
                  return (
                    <button
                      type="button"
                      key={department}
                      onClick={() => update("departments", selected ? draft.departments.filter((item) => item !== department) : [...draft.departments, department])}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ${selected ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}
                    >
                      {department}
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>

          <div className="mt-4">
            <Field label="Summary">
              <textarea className="form-control min-h-24" value={draft.summary} onChange={(e) => update("summary", e.target.value)} />
            </Field>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="section-label">Details</h3>
              <div className="mt-3 space-y-2">
                {draft.details.map((detail, index) => (
                  <input
                    key={`${index}-${detail.slice(0, 12)}`}
                    className="form-control"
                    value={detail}
                    onChange={(e) => update("details", draft.details.map((item, itemIndex) => itemIndex === index ? e.target.value : item))}
                  />
                ))}
                <button className="secondary-button" onClick={() => update("details", [...draft.details, ""])}>+ Add detail</button>
              </div>
            </div>

            <div>
              <h3 className="section-label">Action items</h3>
              <div className="mt-3 space-y-3">
                {draft.actionItems.length === 0 && <p className="empty-state">No follow-up identified.</p>}
                {draft.actionItems.map((item, index) => (
                  <div key={`${index}-${item.task.slice(0, 12)}`} className="rounded-xl border border-slate-700 bg-slate-950 p-3">
                    <input className="form-control" value={item.task} onChange={(e) => updateAction(index, "task", e.target.value)} placeholder="Action" />
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <input className="form-control" value={item.owner} onChange={(e) => updateAction(index, "owner", e.target.value)} placeholder="Owner unknown" />
                      <input className="form-control" value={item.dueAt} onChange={(e) => updateAction(index, "dueAt", e.target.value)} placeholder="Due time unknown" />
                    </div>
                  </div>
                ))}
                <button className="secondary-button" onClick={() => update("actionItems", [...draft.actionItems, { task: "", owner: "", dueAt: "", status: "open" }])}>+ Add action</button>
              </div>
            </div>
          </div>

          {draft.uncertainties.length > 0 && (
            <div className="mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
              <h3 className="font-semibold text-amber-200">Confirm before publishing</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-100/80">
                {draft.uncertainties.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-800 pt-5">
            <button className="secondary-button" onClick={() => setDraft(null)}>Discard draft</button>
            <button className="rounded-xl bg-emerald-400 px-5 py-3 font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-40" onClick={publishNote} disabled={saving || !draft.title.trim() || !draft.summary.trim()}>
              {saving ? "Publishing…" : "Publish to team"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

function NotesView({ refreshKey }) {
  const [notes, setNotes] = useState([]);
  const [filters, setFilters] = useState({ search: "", department: "", priority: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams(filters);
    try {
      const response = await fetch(`${API_BASE}/api/notes?${params}`);
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.error || "Failed to load notes");
      setNotes(data.notes);
    } catch (err) {
      setError(err.message || "Failed to load notes");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timeout = setTimeout(loadNotes, 250);
    return () => clearTimeout(timeout);
  }, [loadNotes, refreshKey]);

  return (
    <div>
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-col gap-3 md:flex-row">
          <input className="form-control flex-1" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="Search shows, headlines, or summaries…" />
          <select className="form-control md:w-44" value={filters.department} onChange={(e) => setFilters({ ...filters, department: e.target.value })}>
            <option value="">All departments</option>
            {departments.map((value) => <option key={value}>{value}</option>)}
          </select>
          <select className="form-control md:w-36" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">All priorities</option>
            <option>routine</option><option>important</option><option>urgent</option>
          </select>
        </div>
      </section>

      {error && <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-200">{error}</div>}
      {loading && <p className="py-12 text-center text-slate-500">Loading notes…</p>}
      {!loading && notes.length === 0 && <p className="py-12 text-center text-slate-500">No notes match these filters.</p>}

      <div className="mt-4 space-y-3">
        {notes.map((note) => {
          const priorityTone = note.priority === "urgent" ? "red" : note.priority === "important" ? "amber" : "slate";
          return (
            <article key={note._id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 transition hover:border-slate-700">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="mb-2 flex flex-wrap gap-2">
                    {note.priority && <Badge tone={priorityTone}>{note.priority}</Badge>}
                    {note.noteType && <Badge>{note.noteType}</Badge>}
                    {note.departments?.map((department) => <Badge key={department}>{department}</Badge>)}
                  </div>
                  <h2 className="text-lg font-semibold text-white">{note.title}</h2>
                  <p className="mt-1 text-sm text-slate-400">{note.showName || "Show not specified"}{note.airDate ? ` · ${note.airDate}` : ""}</p>
                </div>
                <time className="text-xs text-slate-500">{note.createdAt ? new Date(note.createdAt).toLocaleString() : ""}</time>
              </div>
              <p className="mt-4 leading-7 text-slate-300">{note.summary || note.cleanedNote}</p>
              {note.details?.length > 0 && (
                <div className="mt-4 border-t border-slate-800 pt-4">
                  <p className="section-label">Details</p>
                  <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-300">
                    {note.details.map((detail, index) => (
                      <li key={`${index}-${detail}`}>{detail}</li>
                    ))}
                  </ul>
                </div>
              )}
              {note.actionItems?.length > 0 && (
                <div className="mt-4 border-t border-slate-800 pt-4">
                  <p className="section-label">Action items</p>
                  <ul className="mt-2 space-y-2 text-sm text-slate-300">
                    {note.actionItems.map((item) => (
                      <li key={item._key} className="flex items-start gap-2">
                        <span className={item.status === "done" ? "text-emerald-400" : "text-cyan-400"}>{item.status === "done" ? "✓" : "→"}</span>
                        <span>{item.task}{item.owner ? ` — ${item.owner}` : ""}{item.dueAt ? ` · ${item.dueAt}` : ""}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {note.uncertainties?.length > 0 && (
                <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
                  <p className="section-label text-amber-300">Needs confirmation</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-100/75">
                    {note.uncertainties.map((item, index) => (
                      <li key={`${index}-${item}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {note.tags?.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {note.tags.map((tag) => <Badge key={tag}>#{tag}</Badge>)}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default function NoteCleaner() {
  const [view, setView] = useState("capture");
  const [refreshKey, setRefreshKey] = useState(0);

  function handlePublished() {
    setRefreshKey((key) => key + 1);
    setView("notes");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/90 px-5 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">Stage Notes</p>
            <h1 className="text-xl font-bold">Production memory, kept clear</h1>
          </div>
          <nav className="flex rounded-xl bg-slate-900 p-1" aria-label="Main navigation">
            {[["capture", "Capture"], ["notes", "Notes"]].map(([value, label]) => (
              <button key={value} onClick={() => setView(value)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === value ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"}`}>{label}</button>
            ))}
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-5 py-7">
        {view === "capture" ? <CaptureView onPublished={handlePublished} /> : <NotesView refreshKey={refreshKey} />}
      </div>
    </main>
  );
}
