// Vercel Serverless Function: /api/chat
// Proxies Mirror's Godot Web build requests to OpenAI Chat Completions
// while keeping API keys strictly server-side in Vercel Environment Variables.
// Zero user content or API keys are ever logged.

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const ALLOWED_MODELS = new Set(["gpt-4o-mini", "gpt-4o"]);
const ALLOWED_ROLES = new Set(["system", "user", "assistant"]);
const MAX_MESSAGES = 12;
const MAX_TOKENS_CAP = 2048;
const TIMEOUT_MS = 28000;

function pickApiKey(purpose) {
  const cleanPurpose = String(purpose || "").trim().toLowerCase();
  if (cleanPurpose === "personal_world") {
    return (process.env.PERSONAL_WORLD_API_KEY || process.env.OPENAI_API_KEY || "").trim();
  }
  if (cleanPurpose === "alternate_world") {
    return (process.env.ALTERNATE_WORLD_API_KEY || process.env.OPENAI_API_KEY || "").trim();
  }
  return (process.env.OPENAI_API_KEY || process.env.ALTERNATE_WORLD_API_KEY || process.env.PERSONAL_WORLD_API_KEY || "").trim();
}

function isOriginAllowed(req) {
  const rawList = (process.env.ALLOWED_ORIGINS || "").trim();
  if (!rawList) return true;
  const origin = String(req.headers.origin || "").trim();
  if (!origin) return true;
  const allowed = rawList.split(",").map((s) => s.trim()).filter(Boolean);
  return allowed.includes(origin);
}

function setCorsHeaders(req, res) {
  const origin = String(req.headers.origin || "").trim();
  if (origin && isOriginAllowed(req)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Mirror-Purpose");
  res.setHeader("Cache-Control", "no-store");
}

module.exports = async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed" });
  }

  if (!isOriginAllowed(req)) {
    return res.status(403).json({ error: "origin_not_allowed" });
  }

  const purpose = req.headers["x-mirror-purpose"] || "";
  const apiKey = pickApiKey(purpose);
  if (!apiKey) {
    return res.status(503).json({ error: "openai_key_not_configured" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "invalid_json" });
    }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "invalid_payload" });
  }

  const model = typeof body.model === "string" ? body.model.trim() : "";
  if (!ALLOWED_MODELS.has(model)) {
    return res.status(400).json({ error: "model_not_allowed" });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) {
    return res.status(400).json({ error: "invalid_messages" });
  }

  const cleanMessages = [];
  for (const m of body.messages) {
    if (!m || typeof m !== "object") {
      return res.status(400).json({ error: "invalid_message_item" });
    }
    const role = typeof m.role === "string" ? m.role.trim() : "";
    const content = typeof m.content === "string" ? m.content : "";
    if (!ALLOWED_ROLES.has(role) || !content || content.length > 24000) {
      return res.status(400).json({ error: "invalid_message_content" });
    }
    cleanMessages.push({ role, content });
  }

  const rawMax = Number(body.max_tokens);
  const maxTokens = Number.isFinite(rawMax)
    ? Math.max(64, Math.min(MAX_TOKENS_CAP, Math.round(rawMax)))
    : 700;

  const rawTemp = Number(body.temperature);
  const temperature = Number.isFinite(rawTemp)
    ? Math.max(0, Math.min(1, rawTemp))
    : 0.6;

  const upstreamPayload = {
    model,
    messages: cleanMessages,
    max_tokens: maxTokens,
    temperature,
    response_format: { type: "json_object" },
  };

  if (Number.isInteger(body.seed) && body.seed > 0) {
    upstreamPayload.seed = body.seed;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(OPENAI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(upstreamPayload),
      signal: controller.signal,
    });

    const text = await upstream.text();
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(upstream.status).send(text);
  } catch (err) {
    const isTimeout = err && err.name === "AbortError";
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? "upstream_timeout" : "upstream_network_error",
    });
  } finally {
    clearTimeout(timer);
  }
};
