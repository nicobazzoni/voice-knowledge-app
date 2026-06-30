import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import { createClient } from "@sanity/client";

dotenv.config({ path: ".env.local" });

const sanity = createClient({
  projectId: process.env.SANITY_PROJECT_ID,
  dataset: process.env.SANITY_DATASET || "production",
  apiVersion: process.env.SANITY_API_VERSION || "2025-01-01",
  token: process.env.SANITY_WRITE_TOKEN,
  useCdn: false,
});

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.post("/api/clean-note", async (req, res) => {
  try {
    const { note } = req.body;

    if (!note || !note.trim()) {
      return res.status(400).json({ error: "Note is required" });
    }

    const response = await client.responses.create({
      model: "gpt-5",
      input: `
You are cleaning messy live television operations notes.

Turn the raw note into a concise, structured operational note.

Use this format:

Show:
Department:
Technical Notes:
- 
Production Notes:
- 
Talent Notes:
- 
Follow-Up:
- 

If a section has no relevant info, write "None."

Raw note:
${note}
      `,
    });

    res.json({ cleanedNote: response.output_text });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to clean note" });
  }
});


app.post("/api/save-note", async (req, res) => {
  try {
    const { rawNote, cleanedNote } = req.body;

    if (!cleanedNote || !cleanedNote.trim()) {
      return res.status(400).json({ error: "Cleaned note is required" });
    }

    const doc = {
      _type: "knowledgeNote",
      title: `Operational Note - ${new Date().toLocaleDateString()}`,
      rawNote,
      cleanedNote,
      createdAt: new Date().toISOString(),
      status: "published",
    };

    const saved = await sanity.create(doc);

    res.json({ saved });
  } catch (error) {
    console.error("Sanity save error:", error);
    res.status(500).json({ error: "Failed to save note" });
  }
});

app.listen(port, () => {
  console.log(`API server running on http://localhost:${port}`);
});