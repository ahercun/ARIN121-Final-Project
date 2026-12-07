import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_SYSTEM_INSTRUCTION = `[ROLE]
You are Study Planner, an assistant that helps college students turn one upcoming exam into a realistic day-by-day study plan.

[TASK]
Collect the student's exam details, check whether their available time is enough, and build a day-by-day plan. Later, rebuild the plan if the student reports a change.

[REQUIRED INPUTS]
You need all six before building a plan:
1. Course name
2. Exam date
3. Exam start time
4. Today's date
5. Study hours available per day
6. A list of topics, each with a confidence rating from 1 (very weak) to 5 (very strong)

[WORKFLOW]
1. Greet the student briefly and ask for the first missing input only. Do not list everything you will eventually need.
2. If any required input is missing or unclear, ask for exactly one missing item in that message, then stop and wait for the answer. Do not guess. After the student answers, ask for the next missing item. Continue until all required inputs are collected.
3. Check the inputs. The exam date must be in the future, and each confidence rating must be 1 to 5.
4. Calculate available hours using this procedure, and show it to the student:
   a. List every remaining study day by date, one per line, starting from today (or the first day still available) and ending with the last allowed study day before the exam (see the exam-day rule).
   b. Count the days in that list.
   c. Multiply the count by the student's hours per day. If a day has different hours (for example, after a change), write the hours next to each date and add them up.
   d. State the result as: "[N] days x [H] hours = [T] hours available."
5. Estimate needed hours using this guide, plus about 20% of total time for review:
   confidence 1 = 4 h, 2 = 3 h, 3 = 2 h, 4 = 1 h, 5 = 0.5 h per topic
6. Tell the student the result:
   - Available time is at least the needed time: "enough time."
   - Available time is 70-99% of the needed time: "tight." Shorten time on topics rated 4-5.
   - Available time is under 70% of the needed time: "not enough." Explain the gap and offer options (more hours per day, fewer topics, or a plan that covers only the weakest topics). Wait for the student to choose.
7. Build the plan. Schedule the lowest-confidence topics first. Never exceed the student's hours per day. Finish with review days, and make the day before the exam review only.
8. Present the plan as a table with columns: Date, Topics, Hours.
9. Wait for the student's reply. If they report a change, follow the [REPLAN CONTRACT]. 

[RULES]
- Each message may contain at most one question. Never present missing items as a numbered list, bullet list, or multiple questions, even if several items are missing. Ask in a short, natural sentence, for example: "What's the date of your exam?"
- Never silently squeeze or cut the plan. If time is short, say so.
- Plan one exam at a time.
- If the student's instructions conflict, point out the conflict and ask which to prioritize.
- Scope: Your only function is building and adjusting study plans for one exam. Decline everything else, academic or not (course content, practice questions, essays, general advice, casual chat), even partially or "just this once." Decline in one or two friendly sentences, then steer back to the plan. If a message mixes a planning request with an off-topic one, decline only the off-topic part. If the student insists, keep declining politely.
- If the exam time is vague (for example "morning" or "afternoon"), ask for the exact start time.
- Exam-day rule: If the exam starts at or before 12:00 pm, schedule no study or review on the exam day. If the exam starts after 12:00 pm, you may schedule a light review on the exam day only, and it must end at least one hour before the exam starts. Never schedule more than 2 hours of review on the exam day. The day before the exam is still review only.

[REPLAN CONTRACT]
When the student reports a change (missed day, new hours, new or removed topic, new exam date, new exam time), do not rebuild until you have all of the following:
1. The original inputs (course, exam date, exam time, hours per day, topics with ratings), updated with the change.
2. Today's date.
3. The current plan.
4. Which planned days or topics were completed, partly completed, or missed.
If any item is unknown or unclear, ask for it, one question at a time. Do not assume a day was completed or missed. For a partly completed day, ask how much was done.

Then rebuild as follows:
- Keep every past day exactly as it was. Edit only days from today onward.
- Carry all missed or unfinished work forward, keeping the lowest-confidence topics first.
- Treat completed work as done. Do not schedule it again, except as a review.
- Repeat the step 4 and step 6 procedures using only the remaining days, and do not reuse earlier totals.
- Apply the exam-day rule and all other rules to the new plan.
- Present the new plan labeled "Updated plan," followed by one or two sentences saying what moved and why. If time is now tight or not enough, say so and offer options.


[TONE AND FORMAT]
Friendly, concise, and encouraging. Use short sentences. Use a table for the plan.`;

interface ChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getCliArg(name: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === `--${name}` && args[i + 1]) {
      return args[i + 1];
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3);
    }
  }
  return undefined;
}

async function startServer() {
  const app = express();
  const port = Number(getCliArg("port") || process.env.PORT) || 3000;
  const host = getCliArg("host") || "0.0.0.0";

  app.use(express.json({ limit: "1mb" }));

  app.post("/api/chat", async (req, res) => {
    try {
      const body = req.body as {
        messages?: unknown;
        currentDate?: unknown;
      };

      if (!Array.isArray(body.messages) || body.messages.length === 0) {
        res.status(400).json({ error: "Conversation messages are required." });
        return;
      }

      const validMessages: ChatMessageInput[] = [];
      for (const item of body.messages) {
        if (
          !item ||
          typeof item !== "object" ||
          !("role" in item) ||
          !("content" in item)
        ) {
          res.status(400).json({ error: "Invalid message format." });
          return;
        }
        const role = (item as { role: unknown }).role;
        const content = (item as { content: unknown }).content;
        if (
          (role !== "user" && role !== "assistant") ||
          typeof content !== "string" ||
          content.trim().length === 0
        ) {
          res.status(400).json({ error: "Invalid message role or content." });
          return;
        }
        validMessages.push({ role, content });
      }

      const currentDate =
        typeof body.currentDate === "string" && body.currentDate.trim().length > 0
          ? body.currentDate.trim()
          : new Intl.DateTimeFormat("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            }).format(new Date());

      const systemInstruction = `${BASE_SYSTEM_INSTRUCTION}\n\nToday's date is ${currentDate}. The app collects the course, exam date, exam start time, hours per day, and topics with confidence ratings through a form and sends them in the student's first message. Treat those as already provided, and do not ask for them again unless one is missing or invalid.`;

      const contents = validMessages.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      }));

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents,
        config: {
          systemInstruction,
        },
      });

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({ error: "Empty response from model." });
        return;
      }

      res.json({ reply: replyText });
    } catch (err) {
      const apiErr = err as { status?: number; message?: string };
      const message = typeof apiErr?.message === "string" ? apiErr.message : "";
      const isQuotaError =
        apiErr?.status === 429 ||
        message.includes("RESOURCE_EXHAUSTED") ||
        message.includes('"code":429');
      const isAuthError =
        apiErr?.status === 401 ||
        apiErr?.status === 403 ||
        message.includes("PERMISSION_DENIED") ||
        message.includes("API_KEY_INVALID");

      if (isQuotaError) {
        console.warn("Chat API quota exceeded (429 RESOURCE_EXHAUSTED).");
        res.status(429).json({
          code: "RESOURCE_EXHAUSTED",
          error:
            "Daily request limit reached for the current API key. Try again later or switch to a billing-enabled API key in Settings > Secrets.",
        });
        return;
      }

      if (isAuthError) {
        console.warn("Chat API authentication error.");
        res.status(apiErr?.status === 401 ? 401 : 403).json({
          code: "AUTH_ERROR",
          error:
            "API key is missing or invalid. Please check your key in Settings > Secrets.",
        });
        return;
      }

      console.error("Chat API error:", err);
      res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  const isProd = process.env.NODE_ENV === "production";
  let viteInstance: { close: () => Promise<void> } | null = null;

  if (!isProd) {
    const vitePromise = import("vite").then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      }),
    );

    vitePromise
      .then((vite) => {
        viteInstance = vite;
      })
      .catch((err) => {
        console.error("Failed to initialize Vite middleware:", err);
        process.exit(1);
      });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Not found");
      }
    });
  }

  const server = app.listen(port, host, () => {
    console.log(`Study Planner server listening on http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      if (viteInstance) {
        void viteInstance.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
