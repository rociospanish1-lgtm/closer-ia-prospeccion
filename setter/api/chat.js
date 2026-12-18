// Setter IA de Rocío Pineda IA: endpoint de chat para Vercel.
// POST /api/chat  { messages: [{ role: "user" | "assistant", content: "..." }] }
// Respuesta: { reply: "...", handoff: true | false }

const fs = require("fs");
const path = require("path");

const SYSTEM_PROMPT = fs.readFileSync(
  path.join(process.cwd(), "prompts", "setter.md"),
  "utf8"
);

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_MESSAGES = 40;
const MAX_CHARS = 2000;

function cleanMessages(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim()
    )
    .slice(-MAX_MESSAGES)
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content.slice(0, MAX_CHARS) }],
    }));
}

async function notifyHandoff(summary, transcript) {
  const text = `${summary}\n\n--- Conversación ---\n${transcript}`;

  if (process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || "Setter IA <onboarding@resend.dev>",
        to: [process.env.NOTIFY_EMAIL],
        subject: "Setter IA: clínica lista para ti",
        text,
      }),
    }).catch((e) => console.error("Resend error", e));
  }

  if (process.env.WEBHOOK_URL) {
    await fetch(process.env.WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ summary, transcript }),
    }).catch((e) => console.error("Webhook error", e));
  }

  console.log("HANDOFF\n" + text);
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", process.env.ALLOWED_ORIGIN || "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "Falta GEMINI_API_KEY en Vercel" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const contents = cleanMessages(body.messages);
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    return res.status(400).json({ error: "Envía messages con un último mensaje de user" });
  }

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 600 },
        }),
      }
    );

    if (!r.ok) {
      console.error("Gemini error", r.status, await r.text());
      return res.status(502).json({ error: "El agente no está disponible ahora mismo" });
    }

    const data = await r.json();
    const raw =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

    const match = raw.match(/<<RESUMEN>>([\s\S]*?)<<FIN>>/);
    const reply = raw.replace(/<<RESUMEN>>[\s\S]*?<<FIN>>/, "").trim();

    if (match) {
      const transcript = contents
        .map((c) => `${c.role === "user" ? "Clínica" : "Setter"}: ${c.parts[0].text}`)
        .concat(`Setter: ${reply}`)
        .join("\n");
      await notifyHandoff(match[1].trim(), transcript);
    }

    return res.status(200).json({
      reply: reply || "¿Me cuentas un poco cómo recibís hoy los mensajes de las clientas?",
      handoff: Boolean(match),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Error interno" });
  }
};
