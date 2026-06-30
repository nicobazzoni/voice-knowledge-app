import { useState } from "react";

const sampleNote =
  "Judge Jeanine camera 4 lost tally after first break reset at CCU if happens again talent wanted monitor dimmer graphics asked for countdown before cold open";

export default function NoteCleaner() {
  const [rawNote, setRawNote] = useState(sampleNote);
  const [cleanedNote, setCleanedNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  async function handleCleanNote() {
    if (!rawNote.trim()) return;

    setLoading(true);
    setError("");
    setCleanedNote("");
    setSaveMessage("");

    try {
      const response = await fetch("http://localhost:3001/api/clean-note", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ note: rawNote }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to clean note");
      }

      setCleanedNote(data.cleanedNote);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveNote() {
    if (!cleanedNote.trim()) return;

    setSaving(true);
    setSaveMessage("");
    setError("");

    try {
      const response = await fetch("http://localhost:3001/api/save-note", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          rawNote,
          cleanedNote,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save note");
      }

      setSaveMessage("Note saved successfully.");
    } catch (err) {
      setError(err.message || "Something went wrong while saving");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 p-6">
      <section className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Voice-to-Knowledge Note Cleaner
          </h1>
          <p className="mt-2 text-neutral-400">
            Paste a messy operational note and convert it into concise,
            structured knowledge.
          </p>
        </div>

        <textarea
          value={rawNote}
          onChange={(e) => setRawNote(e.target.value)}
          className="min-h-40 w-full rounded-xl border border-neutral-700 bg-neutral-900 p-4 text-sm outline-none focus:border-neutral-400"
          placeholder="Paste messy stage manager note..."
        />

        <button
          onClick={handleCleanNote}
          disabled={loading}
          className="rounded-xl bg-white px-5 py-3 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Cleaning..." : "Clean Note"}
        </button>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-300">
            {error}
          </div>
        )}

        {cleanedNote && (
          <div className="rounded-xl border border-neutral-700 bg-neutral-900 p-5">
            <h2 className="mb-3 text-xl font-semibold">Cleaned Note</h2>
            <pre className="whitespace-pre-wrap text-sm leading-6 text-neutral-200">
              {cleanedNote}
            </pre>

            <button
              onClick={handleSaveNote}
              disabled={saving}
              className="mt-4 rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Post Note"}
            </button>

            {saveMessage && (
              <p className="mt-3 text-sm text-emerald-300">{saveMessage}</p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}