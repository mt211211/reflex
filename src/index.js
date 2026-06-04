import {
  AI_MODEL,
  buildChatMessages,
  buildImprovementMessages,
  fallbackSuggestions,
  parseImprovementJson
} from "./reflex-core.js";

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      if (request.method === "OPTIONS") return new Response(null, { status: 204 });
      if (url.pathname === "/api/health") return json({ ok: true, app: "reflex" });
      if (url.pathname === "/api/chat") {
        if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
        return chatResponse(request, env);
      }
      if (url.pathname === "/api/improvements") {
        if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
        return improvementResponse(request, env);
      }
      return env.ASSETS.fetch(request);
    } catch (error) {
      return json({ error: "Reflex hit an unexpected backend error.", detail: String(error?.message || error) }, 500);
    }
  }
};

async function chatResponse(request, env) {
  const body = await readJson(request);
  const question = String(body.question || "").trim().slice(0, 1000);
  if (!question) return json({ error: "Ask Reflex a question first." }, 400);
  const allowed = await checkAiRateLimit(request, env, body.clientId);
  if (!allowed) return json({ error: "You've reached today's Reflex AI limit. Please try again later." }, 429);

  if (env.ENABLE_AI === "true" && env.AI) {
    try {
      const result = await env.AI.run(AI_MODEL, {
        messages: buildChatMessages(body.project, question),
        max_tokens: 700
      });
      return json({ answer: cleanAnswer(result.response), ai: true });
    } catch {
      return json({ error: "Reflex AI is temporarily unavailable. Please try again shortly." }, 502);
    }
  }

  return json({
    answer: "Reflex AI is not enabled in this deployment. The workspace still stores projects, notes, tasks, decisions, logs, and approved improvements locally.",
    ai: false
  });
}

async function improvementResponse(request, env) {
  const body = await readJson(request);
  const allowed = await checkAiRateLimit(request, env, body.clientId);
  if (!allowed) return json({ error: "You've reached today's Reflex AI limit. Please try again later." }, 429);

  if (env.ENABLE_AI === "true" && env.AI) {
    try {
      const result = await env.AI.run(AI_MODEL, {
        messages: buildImprovementMessages(body.project),
        max_tokens: 900
      });
      const suggestions = parseImprovementJson(result.response);
      return json({ suggestions: suggestions.length ? suggestions : fallbackSuggestions(body.project), ai: true });
    } catch {
      return json({ suggestions: fallbackSuggestions(body.project), ai: false });
    }
  }

  return json({ suggestions: fallbackSuggestions(body.project), ai: false });
}

async function checkAiRateLimit(request, env, clientId) {
  if (!env.DB) return true;
  try {
    const limit = Math.max(1, Number(env.AI_DAILY_DEVICE_LIMIT || 80));
    const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("x-forwarded-for") || "local";
    const deviceId = String(clientId || "").match(/^[a-zA-Z0-9_-]{16,100}$/) ? clientId : "";
    const clientKey = await sha256Hex(deviceId ? `device:${deviceId}` : `fallback:${ip}:${request.headers.get("user-agent") || ""}`);
    const windowStart = new Date().toISOString().slice(0, 10);
    const row = await env.DB.prepare(
      "SELECT count FROM ai_usage WHERE client_key = ? AND window_start = ?"
    ).bind(clientKey, windowStart).first();
    if ((row?.count || 0) >= limit) return false;
    await env.DB.prepare(`
      INSERT INTO ai_usage (client_key, window_start, count, updated_at)
      VALUES (?, ?, 1, ?)
      ON CONFLICT(client_key, window_start)
      DO UPDATE SET count = count + 1, updated_at = excluded.updated_at
    `).bind(clientKey, windowStart, new Date().toISOString()).run();
    return true;
  } catch {
    return true;
  }
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function cleanAnswer(value) {
  return String(value || "").trim() || "I could not produce an answer. Try asking again with more project context.";
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8"
    }
  });
}
