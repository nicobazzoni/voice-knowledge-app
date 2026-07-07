import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import { createClient } from "@sanity/client";
import { defineQuery } from "groq";

dotenv.config({ path: ".env.local" });

const sanity = createClient({
  projectId: process.env.SANITY_PROJECT_ID,
  dataset: process.env.SANITY_DATASET || "production",
  apiVersion: process.env.SANITY_API_VERSION || "2025-01-01",
  token: process.env.SANITY_WRITE_TOKEN,
  useCdn: false,
});

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const app = express();
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "100kb" }));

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

const noteSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    showName: { type: "string" },
    airDate: { type: "string" },
    departments: {
      type: "array",
      items: { type: "string", enum: departments },
    },
    noteType: {
      type: "string",
      enum: ["incident", "request", "change", "reminder", "general"],
    },
    priority: { type: "string", enum: ["routine", "important", "urgent"] },
    summary: { type: "string" },
    details: { type: "array", items: { type: "string" } },
    actionItems: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          task: { type: "string" },
          owner: { type: "string" },
          dueAt: { type: "string" },
          status: { type: "string", enum: ["open", "done"] },
        },
        required: ["task", "owner", "dueAt", "status"],
      },
    },
    uncertainties: { type: "array", items: { type: "string" } },
    tags: { type: "array", items: { type: "string" } },
  },
  required: [
    "title",
    "showName",
    "airDate",
    "departments",
    "noteType",
    "priority",
    "summary",
    "details",
    "actionItems",
    "uncertainties",
    "tags",
  ],
};

const NOTES_QUERY = defineQuery(/* groq */ `
  *[
    _type == "knowledgeNote" &&
    ($department == "" || $department in departments) &&
    ($priority == "" || priority == $priority) &&
    ($search == "" || title match $search || summary match $search || showName match $search)
  ] | order(createdAt desc, _id desc)[0...100] {
    _id,
    title,
    showName,
    airDate,
    departments,
    noteType,
    priority,
    summary,
    details,
    actionItems[]{_key, task, owner, dueAt, status},
    uncertainties,
    tags,
    createdAt,
    status,
    cleanedNote
  }
`);

app.post("/api/clean-note", async (req, res) => {
  try {
    const note = typeof req.body.note === "string" ? req.body.note.trim() : "";

    if (!note) return res.status(400).json({ error: "Note is required" });
    if (note.length > 10000) {
      return res.status(400).json({ error: "Note must be under 10,000 characters" });
    }

    const model = process.env.OPENAI_MODEL || "gpt-5.4-mini";
    const reasoning = model === "gpt-5"
      ? { effort: "minimal" }
      : model.startsWith("gpt-5.4") || model.startsWith("gpt-5.5")
        ? { effort: "none" }
        : undefined;

    const response = await client.responses.create({
      model,
      ...(reasoning ? { reasoning } : {}),
      input: [
        {
          role: "developer",
          content:
            "Organize live television stage-management notes. Preserve facts, use concise operational language, and never invent missing names, dates, owners, or technical details. Put missing or ambiguous information in uncertainties. Use an empty string or empty array when information is absent.",
        },
        { role: "user", content: note },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "operational_note",
          strict: true,
          schema: noteSchema,
        },
      },
    });

    res.json({ note: JSON.parse(response.output_text) });
  } catch (error) {
    console.error("OpenAI note-cleaning error:", error);
    res.status(500).json({ error: "Failed to organize note" });
  }
});

app.get("/api/notes", async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const department = departments.includes(req.query.department) ? req.query.department : "";
    const priority = ["routine", "important", "urgent"].includes(req.query.priority)
      ? req.query.priority
      : "";

    const notes = await sanity.fetch(NOTES_QUERY, {
      search: search ? `*${search}*` : "",
      department,
      priority,
    });

    res.json({ notes });
  } catch (error) {
    console.error("Sanity fetch error:", error);
    res.status(500).json({ error: "Failed to load notes" });
  }
});

app.post("/api/save-note", async (req, res) => {
  try {
    const { rawNote, note } = req.body;

    if (!note?.title?.trim() || !note?.summary?.trim()) {
      return res.status(400).json({ error: "Title and summary are required" });
    }

    const doc = {
      _type: "knowledgeNote",
      title: note.title.trim(),
      showName: note.showName?.trim() || "",
      airDate: note.airDate || "",
      departments: Array.isArray(note.departments) ? note.departments : [],
      noteType: note.noteType || "general",
      priority: note.priority || "routine",
      summary: note.summary.trim(),
      details: Array.isArray(note.details) ? note.details.filter(Boolean) : [],
      actionItems: Array.isArray(note.actionItems)
        ? note.actionItems.filter((item) => item.task?.trim()).map((item) => ({
            _key: crypto.randomUUID(),
            task: item.task.trim(),
            owner: item.owner?.trim() || "",
            dueAt: item.dueAt || "",
            status: item.status === "done" ? "done" : "open",
          }))
        : [],
      uncertainties: Array.isArray(note.uncertainties) ? note.uncertainties.filter(Boolean) : [],
      tags: Array.isArray(note.tags) ? note.tags.filter(Boolean) : [],
      rawNote: typeof rawNote === "string" ? rawNote : "",
      createdAt: new Date().toISOString(),
      status: "published",
    };

    const saved = await sanity.create(doc);
    res.status(201).json({ saved });
  } catch (error) {
    console.error("Sanity save error:", error);
    res.status(500).json({ error: "Failed to save note" });
  }
});

export default app;
