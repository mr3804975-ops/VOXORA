import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.ELEVENLABS_API_KEY || "";
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || "";

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "40kb" }));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: "draft-7", legacyHeaders: false }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, providerConfigured: Boolean(API_KEY), provider: API_KEY ? "elevenlabs" : null });
});

app.get("/api/voices", async (_req, res) => {
  if (!API_KEY) return res.status(503).json({ error: "AI provider is not configured yet. Add ELEVENLABS_API_KEY on the server." });
  try {
    const upstream = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": API_KEY, "accept": "application/json" },
      signal: AbortSignal.timeout(15000)
    });
    if (!upstream.ok) return res.status(upstream.status).json({ error: "Could not load voices from the provider." });
    const data = await upstream.json();
    res.json({ voices: (data.voices || []).map(v => ({ id: v.voice_id, name: v.name, category: v.category || "voice" })) });
  } catch {
    res.status(502).json({ error: "Voice provider is temporarily unavailable." });
  }
});

app.post("/api/speech", async (req, res) => {
  if (!API_KEY) return res.status(503).json({ error: "AI generation is not configured. Browser preview is available; add the server API key to enable MP3 generation." });
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  const voiceId = typeof req.body?.voiceId === "string" && /^[a-zA-Z0-9_-]{3,100}$/.test(req.body.voiceId)
    ? req.body.voiceId : DEFAULT_VOICE_ID;
  const modelId = "eleven_multilingual_v2";
  const speed = Number(req.body?.speed);
  const stability = Number(req.body?.stability);
  if (!text) return res.status(400).json({ error: "Please enter text before generating audio." });
  if (text.length > 5000) return res.status(413).json({ error: "Text is too long. Maximum length is 5,000 characters." });
  if (!voiceId) return res.status(400).json({ error: "Choose a voice from the provider voice list or set ELEVENLABS_VOICE_ID." });
  const safeSpeed = Number.isFinite(speed) ? Math.min(1.2, Math.max(0.7, speed)) : 1;
  const safeStability = Number.isFinite(stability) ? Math.min(1, Math.max(0, stability)) : 0.5;
  try {
    const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: "POST",
      headers: {
        "xi-api-key": API_KEY,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg"
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: { stability: safeStability, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed: safeSpeed }
      }),
      signal: AbortSignal.timeout(60000)
    });
    if (!upstream.ok) {
      const message = upstream.status === 401 ? "The server API key was rejected. Check ELEVENLABS_API_KEY." :
        upstream.status === 429 ? "The provider rate limit or quota was reached. Try again later." :
        "The AI voice provider could not generate this audio.";
      return res.status(upstream.status).json({ error: message });
    }
    const audio = Buffer.from(await upstream.arrayBuffer());
    res.set({ "Content-Type": "audio/mpeg", "Content-Length": String(audio.length), "Cache-Control": "no-store" });
    res.send(audio);
  } catch {
    res.status(502).json({ error: "Audio generation timed out or the provider is unavailable." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`VOXORA is running at http://localhost:${PORT}`));
