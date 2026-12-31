import { speechConfig, renderAudio, ssml } from "./azure-speech.mjs";
import { speakers, lines } from "./public/voice-lines.js";
import { speechText } from "./public/speech-text.js";
import { redact } from "./readonly.mjs";

// Requests identify a preset, a current issue, or the last matching chat turn.
// Never accept prose, a voice URL, or SSML from a browser.
export function speechBody(data, snapshot, reply) {
  if (
    !data ||
    !Object.keys(data).every(
      (k) =>
        ["kind", "speaker", "lang", "agentId", "issueId", "receipt"].includes(
          k,
        ) && typeof data[k] === "string",
    )
  )
    return;
  const { kind, speaker, lang, agentId, issueId, receipt } = data;
  if (
    !Object.hasOwn(speakers, speaker) ||
    !Object.hasOwn(lines, kind) ||
    !["zh", "en"].includes(lang)
  )
    return;
  if (!agentId && !issueId && !receipt) return ssml(speaker, kind, lang);
  if (snapshot?.stale || !snapshot?.agents.some((a) => a.id === agentId))
    return;
  let raw;
  if (kind === "reply" && receipt && !issueId) raw = reply?.(agentId, receipt);
  else if (["blocked", "done"].includes(kind) && issueId && !receipt)
    raw = snapshot.issues.find(
      (i) => i.id === issueId && i.agentId === agentId && i.status === kind,
    )?.title;
  const text = speechText(kind, redact(raw), lang);
  if (text) return ssml(speaker, kind, lang, text);
}

export function speechService(
  host,
  conversations,
  config = speechConfig,
  render = renderAudio,
) {
  let times = [],
    busy = 0;
  const ready = async () => host === "127.0.0.1" && !!(await config());
  async function handle(req, res, snapshot) {
    res.setHeader("Cache-Control", "no-store");
    const fail = (code) => res.writeHead(code).end();
    const local = host + ":" + req.socket.localPort;
    if (
      host !== "127.0.0.1" ||
      req.headers.host !== local ||
      req.headers.origin !== "http://" + local ||
      req.headers["content-type"] !== "application/json"
    )
      return fail(403);
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 2048) return fail(413);
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return fail(400);
    }
    if (conversations?.repliesOnly && (data?.kind !== "reply" || !data.receipt)) return fail(404);
    const body = speechBody(data, snapshot, conversations?.speechReply);
    if (!body) return fail(404);
    const env = await config();
    if (!env) return fail(503);
    const now = Date.now();
    times = times.filter((t) => now - t < 60000);
    if (times.length >= 20 || busy >= 2) return fail(429);
    times.push(now);
    busy++;
    const abort = new AbortController();
    res.once("close", () => abort.abort());
    const timer = setTimeout(() => abort.abort(), 6500);
    try {
      const audio = await render(body, env, fetch, abort.signal);
      if (!res.destroyed)
        res.writeHead(200, { "Content-Type": "audio/mpeg" }).end(audio);
    } catch {
      if (!res.destroyed) fail(502);
    } finally {
      clearTimeout(timer);
      busy--;
    }
  }
  return { handle, ready };
}
