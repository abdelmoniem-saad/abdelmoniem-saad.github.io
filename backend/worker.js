import { needsContext, noteExcerpt, retrieveChunks } from "./retrieval.js";
import { REPLY_STYLE, SYSTEM_PROMPT } from "./prompts.js";

export async function* answerParts(stream) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let completed = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, "\n");
      let boundary;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const event = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = event.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
        if (!data) continue;
        if (data === "[DONE]") {
          completed = true;
          return;
        }
        const frame = JSON.parse(data);
        if (frame.error) throw new Error("Upstream stream failed");
        const choice = frame.choices?.[0];
        if (choice?.finish_reason === "length") throw new Error("Answer exceeded token limit");
        if (choice?.finish_reason === "stop") completed = true;
        const text = choice?.delta?.content;
        if (typeof text === "string") {
          const clean = text.replace(/\u2014/g, ", ").replace(/[\u{1f300}-\u{1faff}\u2600-\u27bf\ufe0f\u200d]/gu, "");
          if (clean) yield clean;
        }
      }
      if (buffer.length > 65536) throw new Error("Invalid upstream event");
      if (done) {
        if (!completed || buffer.trim()) throw new Error("Incomplete upstream stream");
        return;
      }
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = new Headers({ "Cache-Control": "no-store", "Vary": "Origin" });
    let allowed = origin === env.FRONTEND_ORIGIN;
    if (origin && env.APP_ENV === "development") {
      try {
        const address = new URL(origin);
        allowed ||= address.protocol === "http:" && ["localhost", "127.0.0.1"].includes(address.hostname) && address.origin === origin;
      } catch {
        allowed = false;
      }
    }
    if (origin && !allowed) return Response.json({ detail: "Origin is not allowed" }, { status: 403, headers });
    if (origin && allowed) headers.set("Access-Control-Allow-Origin", origin);
    const path = new URL(request.url).pathname;
    const ready = env.CLOUDFLARE_WORKERS_PLAN === "free" && env.AI && env.CHAT_LIMITER;
    if (path === "/health" && request.method === "GET") return Response.json({ status: ready ? "ok" : "unavailable" }, { status: ready ? 200 : 503, headers });
    if (path !== "/chat") return Response.json({ detail: "Not found" }, { status: 404, headers });
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "POST") return Response.json({ detail: "Method is not allowed" }, { status: 405, headers });
    const address = request.headers.get("CF-Connecting-IP");
    if (!ready || !address) return Response.json({ detail: "AI is temporarily unavailable" }, { status: 503, headers });
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(address));
      const key = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
      const { success } = await env.CHAT_LIMITER.limit({ key });
      if (!success) {
        headers.set("Retry-After", "60");
        return Response.json({ detail: "Too many questions. Please wait a minute." }, { status: 429, headers });
      }
    } catch {
      return Response.json({ detail: "AI is temporarily unavailable" }, { status: 503, headers });
    }
    let body;
    try {
      if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) throw new Error("Invalid type");
      const reader = request.body?.getReader();
      if (!reader) throw new Error("Missing body");
      let bytes = 0;
      let text = "";
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 32768) throw new Error("Request is too large");
          text += decoder.decode(value, { stream: true });
        }
        body = JSON.parse(text + decoder.decode());
      } finally {
        await reader.cancel();
        reader.releaseLock();
      }
      if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !["message", "history"].includes(key))) throw new Error("Invalid request");
      if (typeof body.message !== "string" || !body.message.trim() || body.message.length > 500) throw new Error("Invalid message");
      if (!Array.isArray(body.history) || body.history.length > 6) throw new Error("Invalid history");
      if (body.history.some(item => !item || Object.keys(item).length !== 2 || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > (item.role === "user" ? 500 : 2000))) throw new Error("Invalid history item");
    } catch {
      return Response.json({ detail: "Provide a message of 1 to 500 characters and up to 6 history items of 1 to 2000 characters" }, { status: 400, headers });
    }
    console.info(JSON.stringify({ question: body.message, timestamp: new Date().toISOString() }));
    try {
      const questions = [body.message.trim()];
      let start = body.history.length;
      if (needsContext(body.message)) {
        for (let i = body.history.length - 1; i >= 0; i--) {
          const turn = body.history[i];
          if (turn.role !== "user") continue;
          start = i;
          questions.unshift(turn.content.trim());
          if (questions.length === 4 || !needsContext(turn.content)) break;
        }
      }
      if (questions.length === 4) questions.splice(1, 1);
      const query = questions.join("\n");
      const chunks = await retrieveChunks(query, env.AI);
      headers.set("Content-Type", "text/plain; charset=utf-8");
      if (!chunks.length) return new Response("I don't have that information.", { headers });
      const notes = chunks.map(chunk => {
        const source = String(chunk.metadata.source || "").slice(0, 160);
        const title = chunk.text.match(/^#+\s+(.+)$/m)?.[1] || "Project note";
        const project = source.match(/^(?:resume-projects|other-projects)\/([a-z0-9-]+)\.md$/)?.[1] || "";
        return {
          source,
          title: title.slice(0, 100),
          excerpt: noteExcerpt(chunk.text, body.message, query),
          project: project === "this-site" ? "" : project
        };
      });
      const context = chunks.map(chunk => Object.entries(chunk.metadata).map(([key, value]) => `${key}: ${value}`).join("\n") + "\n" + chunk.text).join("\n\n");
      const upstream = await env.AI.run("@cf/google/gemma-4-26b-a4b-it", {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...body.history.slice(start),
          { role: "user", content: `Retrieved evidence:\n${context}\n\nQuestion: ${body.message}\n\n${REPLY_STYLE}` }
        ],
        stream: true,
        chat_template_kwargs: { enable_thinking: false },
        max_tokens: 768,
        temperature: 0
      });
      const parts = answerParts(upstream);
      let first = await parts.next();
      while (!first.done && !first.value.trim()) first = await parts.next();
      if (first.done) throw new Error("Empty answer");
      const encoder = new TextEncoder();
      let pending = first;
      const output = new ReadableStream({
        async pull(controller) {
          try {
            const next = pending || await parts.next();
            pending = null;
            if (next.done) controller.close();
            else controller.enqueue(encoder.encode(next.value));
          } catch {
            controller.error(new Error("Answer stream interrupted"));
          }
        },
        async cancel() { await parts.return(); }
      });
      headers.set("X-Retrieved-Notes", encodeURIComponent(JSON.stringify(notes)));
      headers.set("Access-Control-Expose-Headers", "X-Retrieved-Notes");
      return new Response(output, { headers });
    } catch (error) {
      headers.delete("Content-Type");
      const limited = /quota|rate.limit|neurons|429/i.test(String(error.message));
      return Response.json({ detail: limited ? "Free AI allowance is temporarily unavailable" : "AI could not complete the answer" }, { status: limited ? 503 : 502, headers });
    }
  }
};
