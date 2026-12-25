// Nagebootste Anthropic- en Garmin-API voor de e2e-tests. Er gaat niets naar buiten.
import { createServer } from "node:http";

const usage = { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
const day = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
createServer(async (req, res) => {
  let raw = ""; for await (const c of req) raw += c;
  const json = (o, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/") return json({ ok: true });
  if (url.pathname.endsWith("/token")) { res.writeHead(200); return res.end(`a.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 86_400 })).toString("base64url")}.b`); }
  if (url.pathname !== "/v1/messages") return json(/activit/i.test(url.pathname) && !(Number(url.searchParams.get("start")) > 0) ? [{ activityId: 991, activityName: "Garminloop", activityType: { typeKey: "running" }, startTimeGMT: day(3).slice(0, 19).replace("T", " "), duration: 2400, distance: 7000, averageHR: 148 }] : []);
  const body = JSON.parse(raw), last = body.messages.at(-1).content;
  if (!body.stream) {
    const text = JSON.stringify({ items: [{ name: "Kipfilet", grams: 150, protein: 46, kcal: 165, certain: true }] });
    return json({ id: "msg_1", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage });
  }
  const refuse = typeof last === "string" && last.includes("WEIGER");
  res.writeHead(200, { "content-type": "text/event-stream" });
  const ev = (type, o) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
  ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage } });
  ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
  if (!refuse) for (const t of ["Je eiwit ", `zit goed (${body.messages.length}).`]) ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: t } });
  ev("content_block_stop", { index: 0 });
  ev("message_delta", { delta: { stop_reason: refuse ? "refusal" : "end_turn", stop_sequence: null }, usage });
  ev("message_stop", {}); res.end();
}).listen(3299);
