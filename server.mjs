// Escritório de Agentes — servidor local.
// Lê o workspace Multica pela CLI (`multica ... --output json`) a cada
// POLL_SECONDS e serve um snapshot sanitizado em /api/office, mais o
// frontend estático de ./public. Three.js local via npm ci.
//
// Sem login, só expõe nome, avatar, descrição, status, máquina e a issue
// atual de cada agente. Histórico e ações ficam em actions.mjs, atrás de
// login. Instruções, env, MCP e skills nunca saem do servidor.

import { desktopChanges } from "./desktop-changes.mjs";
import { speechService } from "./speech-service.mjs";
import { sandboxChat } from "./sandbox-chat.mjs";
import { sandboxCast, wardrobeStore, savePortrait } from "./sandbox-cast.mjs";
import { sandboxId, reader, records, issuePages, taskPages, redact } from "./readonly.mjs";
import { createServer } from "node:http";
import { localDesk } from "./local-desk.mjs";
import { localWorkspaces, workspaceScope } from "./local-workspace.mjs";
import { speakers, lines, packFile } from "./public/voice-lines.js";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createActions, hashPassword } from "./actions.mjs";
import { createMeetings } from "./meetings.mjs";
import { createHistory } from "./history.mjs";
import { createManage } from "./manage.mjs";
import { createDemoCli, demoMeetings } from "./demo.mjs";
import { summarize } from "./context.mjs";

// `node server.mjs --hash-password 'senha'` imprime o valor de ADMIN_PASSWORD_HASH.
if (process.argv[2] === "--hash-password") {
  console.log(hashPassword(process.argv[3] ?? ""));
  process.exit(0);
}

const PORT = Number(process.env.PORT ?? 3050);
const HOST = process.env.HOST ?? "127.0.0.1";
const POLL_SECONDS = Number(process.env.POLL_SECONDS ?? 30);
// Leitura leve (só `agent list`) para o status mudar em segundos, não em meio minuto.
const FAST_SECONDS = Number(process.env.FAST_SECONDS ?? 2);

// DEMO=1: agentes fictícios de uma CLI simulada (para conhecer o painel sem um workspace Multica).
const local = process.argv[2] === "--local";
const demoMode = process.env.DEMO === "1";
const sandbox = process.env.ATM_SANDBOX === "1";
if (local && (HOST !== "127.0.0.1" || sandbox || demoMode || process.env.ADMIN_PASSWORD_HASH || process.env.MULTICA_WORKSPACE_ID))
  throw Error("本机工作区选择需要 127.0.0.1 和未固定的只读配置。固定工作区请使用 npm start。");
if (sandbox) {
  if (demoMode || HOST !== "127.0.0.1" || !process.env.ADMIN_PASSWORD_HASH || !process.env.MULTICA_WORKSPACE_ID)
    throw Error("沙盒要求本机监听、登录保护和明确的工作区");
  const resolve = reader({ ...process.env, MULTICA_WORKSPACE_ID: "" });
  if (sandboxId(await resolve(["workspace", "list"])) !== process.env.MULTICA_WORKSPACE_ID)
    throw Error("沙盒工作区不匹配");
}
const PUBLIC_DIR = fileURLToPath(new URL("./public/", import.meta.url));
// Only expose a non-secret display alias and a preference namespace, never CLI settings.
const workspaceId = process.env.MULTICA_WORKSPACE_ID;
const pinnedBinding = demoMode ? null : {
  label: sandbox ? "atm-sandbox" : process.env.ATM_WORKSPACE_LABEL?.slice(0, 64) || (workspaceId ? "已绑定工作区" : "Multica 默认工作区"),
  scope: workspaceScope(process.env.MULTICA_PROFILE, workspaceId, process.env.MULTICA_SERVER_URL),
};
const knownFiles = new Set(Object.keys(speakers).flatMap(id =>
  Object.keys(lines).flatMap(kind => ["zh","en"].map(lang => packFile(id,kind,lang)))));
async function speechPack() {
  const files = await readdir(join(PUBLIC_DIR,"audio/azure")).catch(() => []);
  return files.filter(file => knownFiles.has(file)).sort();
}
// Marca configurável: cada instalação define nome e logo (BRAND_NAME, BRAND_LOGO).
const BRAND_NAME = process.env.BRAND_NAME ?? "";
const BRAND_LOGO = process.env.BRAND_LOGO ?? "";
function brand(body, file) {
  if (!BRAND_NAME && !BRAND_LOGO) return body;
  if (!/\.(html|js)$/.test(file)) return body;
  let s = body.toString("utf8");
  if (BRAND_NAME) s = s.replaceAll("Agent Office", BRAND_NAME).replaceAll("AGENT OFFICE", BRAND_NAME.toUpperCase());
  if (BRAND_NAME && file.endsWith(".html")) {
    const label = BRAND_NAME.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    s = s.replaceAll("TideNest", () => label);
  }
  if (BRAND_LOGO) s = s.replaceAll("/brand/logo.svg", BRAND_LOGO).replaceAll("/brand/tidenest.svg", BRAND_LOGO);
  return Buffer.from(s, "utf8");
}
const LOGIN_PAGE = fileURLToPath(new URL("./login.html", import.meta.url));
const ROBOTS = "noindex, nofollow, noarchive, nosnippet, noimageindex";
const LOOK_FILE = process.env.LOOK_FILE ?? fileURLToPath(new URL("./data/looks.json", import.meta.url));
// Visual (uniforme, pele, cabelo) por agente, escolhido no painel.
const looks = {
  map: {}, // cada instalação guarda o seu em data/looks.json
  async load() {
    try {
      this.map = JSON.parse(await readFile(LOOK_FILE, "utf8"));
    } catch {}
  },
  get(id) {
    return this.map[id] ?? null;
  },
  async set(id, look) {
    if (look) this.map[id] = look;
    else delete this.map[id];
    await mkdir(dirname(LOOK_FILE), { recursive: true });
    await writeFile(LOOK_FILE, JSON.stringify(this.map, null, 1));
  },
};
const MEETING_FILE = process.env.MEETING_FILE ?? fileURLToPath(new URL("./data/meetings.json", import.meta.url));
const ACK_FILE = process.env.ACK_FILE ?? fileURLToPath(new URL("./data/acks.json", import.meta.url));

// Falhas "arquivadas" pelo painel. O Multica não tem como arquivar uma run,
// então o painel guarda quais falhas já foram vistas/tratadas.
const acks = {
  ids: new Map(), // id da run → { at }
  async load() {
    try {
      const raw = JSON.parse(await readFile(ACK_FILE, "utf8"));
      this.ids = new Map(Object.entries(raw.runs ?? {}));
    } catch {}
  },
  has(id) {
    return this.ids.has(id);
  },
  async set(id, on) {
    if (on) this.ids.set(id, { at: new Date().toISOString() });
    else this.ids.delete(id);
    await mkdir(dirname(ACK_FILE), { recursive: true });
    await writeFile(ACK_FILE, JSON.stringify({ runs: Object.fromEntries(this.ids) }, null, 1));
  },
};

// All polling, meeting state, caches and event streams belong to one binding.
async function createOffice(selection) {
  let stopped = false;
  // A separate monitor per binding. The native host drains stdout even while
  // WebKit is hidden. Never forward workspace content to the lock screen.
  const desktop = local && process.env.TIDENEST_MAC_EVENTS === "1"
    ? desktopChanges((kind) => console.log("TIDENEST_EVENT:" + kind))
    : null;
  const DEMO = local ? !selection : demoMode;
  const binding = local ? selection?.binding ?? null : pinnedBinding;
  const multica = DEMO ? createDemoCli() : selection?.read ?? (sandbox ? reader() : reader({ ...process.env, MULTICA_BIN: process.env.MULTICA_BIN || "multica" }));
  const conversations = sandbox && process.env.ATM_CHAT === "1" ? await sandboxChat(process.env, multica) : null;
  const nativeChat = selection && process.env.TIDENEST_MAC_EVENTS === "1"
    ? { repliesOnly: true } : null;
  const speech = speechService(HOST, nativeChat || conversations,
    local && !nativeChat ? async () => null : undefined);

  // "Claude (Studio-Mac)" → "Studio-Mac"
  function machineOf(runtime) {
    const m = /\(([^)]+)\)\s*$/.exec(runtime?.name ?? "");
    return redact(m ? m[1] : runtime?.custom_name || runtime?.name || "未知设备");
  }

  function emojiOf(avatarUrl) {
    return typeof avatarUrl==="string" && avatarUrl.startsWith("emoji:") ? redact(avatarUrl.slice(6)).slice(0,12) : "🤖";
  }

  const issueCache = new Map(); // id → { at, issue }
  const workAt = new Map(); // agentId → última leitura das execuções em andamento
  async function issueById(id) {
    const hit = issueCache.get(id);
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.issue;
    const full = await multica(["issue", "get", id]);
    const project = full.project_id ? (await projectNames().catch(() => new Map())).get(full.project_id) : null;
    const issue = { id: full.id ?? id, identifier: redact(full.identifier), title: redact(full.title), status: full.status, ...(project ? { project } : {}) };
    issueCache.set(id, { at: Date.now(), issue });
    return issue;
  }

  let projectCache = { at: 0, names: new Map() };
  /** id do projeto → nome (cache de 10 min). */
  async function projectNames() {
    if (Date.now() - projectCache.at < 10 * 60_000) return projectCache.names;
    const res = await multica(["project", "list"]);
    const list = Array.isArray(res) ? res : (res.projects ?? []);
    projectCache = { at: Date.now(), names: new Map(list.map((p) => [p.id, redact(p.title ?? p.name ?? "")])) };
    return projectCache.names;
  }

  const contextCache = new Map(); // runId → { at, about, now }
  /** Do que se trata a execução e o que o agente está fazendo agora (mensagens da run, cache de 25 s). */
  async function runContext(runId) {
    const hit = contextCache.get(runId);
    if (hit && Date.now() - hit.at < 25_000) return hit;
    const { about, now } = summarize(await multica(["issue", "run-messages", runId]));
    const ctx = { at: Date.now(), about: redact(about), now: redact(now) };
    contextCache.set(runId, ctx);
    if (contextCache.size > 300) contextCache.delete(contextCache.keys().next().value);
    return ctx;
  }

  const LIVE_RUN = new Set(["running", "dispatched"]);
  const QUEUED_RUN = new Set(["queued", "pending", "waiting_local_directory"]);
  /** O que o agente está fazendo agora: todas as execuções em andamento (e as na fila, marcadas). */
  async function currentWork(agentId) {
    workAt.set(agentId, Date.now());
    const runs = await multica(["agent", "tasks", agentId, "--limit", "15"]);
    const list = records(runs, "tasks", "runs");
    const active = [...list.filter((r) => LIVE_RUN.has(r.status)), ...list.filter((r) => QUEUED_RUN.has(r.status))];
    return Promise.all(
      active.map(async (r) => {
        const queued = QUEUED_RUN.has(r.status);
        const by = DEMO ? r.attribution?.initiator?.name : null;
        const ctx = !DEMO || queued ? null : await runContext(r.id).catch(() => null);
        const base = {
          id: r.id,
          kind: r.kind,
          status: r.status, issueId: r.issue_id,
          createdAt: r.created_at, dispatchedAt: r.dispatched_at,
          startedAt: r.started_at ?? null,
          ...(queued ? { queued: true } : {}),
          ...(by ? { by } : {}),
          ...(ctx?.about ? { about: ctx.about } : {}),
          ...(ctx?.now ? { now: ctx.now } : {}),
        };
        if (r.issue_id) {
          try {
            return { ...base, issue: await issueById(r.issue_id) };
          } catch {
            return base;
          }
        }
        return base;
      }),
    );
  }

  let squadCache = { at: 0, byAgent: new Map() };
  /** agente → nome do squad (cache de 5 min; squads mudam pouco). */
  async function squadsByAgent() {
    if (Date.now() - squadCache.at < 5 * 60_000) return squadCache.byAgent;
    const squads = records(await multica(["squad", "list"]), "squads");
    const byAgent = new Map();
    for (const sq of squads.filter((q) => !q.archived_at)) {
      const members = records(await multica(["squad", "member", "list", sq.id]), "members");
      for (const m of members) {
        if (m.member_type === "agent" && !byAgent.has(m.member_id)) {
          byAgent.set(m.member_id, { name: redact(sq.name), leader: m.role === "leader" });
        }
      }
    }
    squadCache = { at: Date.now(), byAgent };
    return byAgent;
  }

  const triggerCache = new Map(); // autopilot → { at, triggers }
  /** Crons das tarefas agendadas (cache de 10 min; mudam pouco). */
  async function triggersOf(id) {
    const hit = triggerCache.get(id);
    if (hit && Date.now() - hit.at < 10 * 60_000) return hit.triggers;
    const res = await multica(["autopilot", "trigger-list", id]);
    const triggers = (res.triggers ?? [])
      .filter((t) => t.enabled)
      .map((t) => ({ kind: t.kind, cron: t.cron_expression ?? null, tz: t.timezone ?? null, nextRunAt: t.next_run_at ?? null }));
    triggerCache.set(id, { at: Date.now(), triggers });
    return triggers;
  }

  const lastRunCache = new Map(); // autopilot → { at, last }
  /** Última execução (para colorir os quiosques); cache de 5 min. */
  async function lastRunOf(id) {
    const hit = lastRunCache.get(id);
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.last;
    const res = await multica(["autopilot", "runs", id]);
    const r = (res.runs ?? [])[0];
    const last = r ? { id: r.id, status: r.status, at: r.triggered_at ?? r.created_at } : null;
    lastRunCache.set(id, { at: Date.now(), last });
    return last;
  }

  async function buildSchedules() {
    const res = await multica(["autopilot", "list"]);
    const list = records(res,"autopilots");
    const out = [];
    // Em lotes de 6 para não abrir 35 processos da CLI de uma vez.
    for (let i = 0; i < list.length; i += 6) {
      const batch = list.slice(i, i + 6);
      const [triggers, lasts] = await Promise.all([
        Promise.all(batch.map((a) => triggersOf(a.id).catch(() => []))),
        Promise.all(batch.map((a) => lastRunOf(a.id).catch(() => null))),
      ]);
      batch.forEach((a, k) =>
        out.push({
          id: a.id,
          title: redact(a.title),
          agentId: a.assignee_type === "agent" ? a.assignee_id : null,
          status: a.status,
          mode: a.execution_mode,
          nextRunAt: a.next_run_at,
          lastRunAt: a.last_run_at,
          triggers: triggers[k],
          lastRun: lasts[k] ? { ...lasts[k], acked: acks.has(lasts[k].id) } : null,
        }),
      );
    }
    return out.sort((a, b) => (a.nextRunAt ?? "9").localeCompare(b.nextRunAt ?? "9"));
  }

  async function issuePage(status) {
    const {issues,partial} = await issuePages(multica,status);
    return { partial, issues: issues.map(i=>({
      id:i.id, identifier:redact(i.identifier), title:redact(i.title), status,
      agentId:i.assignee_type==="agent"?i.assignee_id:null,
      since:i.since, updatedAt:i.updated_at,
      ...(DEMO ? { description:i.description, notes:i.notes ? [i.notes] : [] } : {}),
    })) };
  }

  async function recentRuns(agents) {
    const runs = [];
    for (let i = 0; i < agents.length; i += 6) {
      await Promise.all(agents.slice(i, i + 6).map(async ({ id }) => {
        const {runs: page} = await taskPages(multica,id).catch(() => ({ runs: [], partial: true }));
        for (const r of page) {
          if (r.completed_at) runs.push({
            id: r.id, agentId: id, issueId: r.issue_id, status: r.status,
            createdAt: r.created_at, dispatchedAt: r.dispatched_at,
            startedAt: r.started_at, completedAt: r.completed_at, kind: r.kind,
          });
        }
      }));
    }
    return runs;
  }

  const villaDirectory = join(process.cwd(), "data");
  const wardrobe = sandbox && process.env.ATM_VILLA_PRESETS === "1"
    ? wardrobeStore(villaDirectory, process.env.MULTICA_WORKSPACE_ID)
    : null;
  let portraitFor;
  async function buildSnapshot() {
    const includeHistory = local || DEMO || handleActions.enabled;
    const [agentsRaw, runtimesRaw, blockedRaw, squads, , schedules, reviewRaw, doneRaw, todoRaw, stages] = await Promise.all([
      multica(["agent", "list"]),
      multica(["runtime", "list"]),
      issuePage("blocked"),
      squadsByAgent().catch(() => new Map()),
      DEMO ? null : meetings.refresh({ persist: false }).catch(() => {}),
      buildSchedules().catch(() => {
        console.error("日程刷新失败");
        return snapshot?.schedules ?? [];
      }),
      // Issues "Em revisão" por agente: quem já entregou e espera revisão.
      issuePage("in_review"), includeHistory ? issuePage("done").catch(() => ({ issues: [], partial: true })) : { issues: [], partial: true },
      includeHistory ? issuePage("todo").catch(() => null) : null,
      includeHistory ? Promise.all(["in_progress", "backlog", "cancelled"].map(status =>
        issuePage(status).catch(() => ({ issues: [], partial: true }))
      )) : [],
    ]);
    const agents = records(agentsRaw,"agents");
    const inReview = new Map();
    for (const i of reviewRaw.issues ?? []) if (i.agentId) inReview.set(i.agentId, (inReview.get(i.agentId) ?? 0) + 1);
    const runtimes = records(runtimesRaw,"runtimes");
    const runtimeById = new Map(runtimes.map((r) => [r.id, r]));
    const blocked = blockedRaw.issues;

    const active = agents.filter((a) => !a.archived_at);
    const work = new Map(
      await Promise.all(
        active
          .filter((a) => a.status === "working")
          .map(async (a) => [a.id, await currentWork(a.id)]),
      ),
    );

    const machines = new Map();
    for (const rt of runtimes) {
      const name = machineOf(rt);
      const m = machines.get(name) ?? { name, online: false, providers: [] };
      m.online ||= rt.status === "online";
      m.providers.push({ provider: redact(rt.provider), online: rt.status === "online" });
      machines.set(name, m);
    }

    if (wardrobe && !portraitFor && active.length) {
      portraitFor = await sandboxCast(villaDirectory, process.env.MULTICA_WORKSPACE_ID, active);
    }
    if (wardrobe) await Promise.all(active.map(a => wardrobe.load(a.id)));
    const out = active.map((a) => {
      const rt = runtimeById.get(a.runtime_id);
      const myBlocked = blocked
        .filter((i) => i.agentId === a.id)
        .map(({ id, identifier, title }) => ({ id, identifier, title: redact(title) }));
      const online = rt?.status === "online";
      let state = "idle";
      if (a.status === "working") state = "working";
      else if (myBlocked.length) state = "blocked";
      else if (!online) state = "offline";
      return {
        id: a.id,
        name: redact(a.name),
        portrait: portraitFor?.(a.id),
        emoji: emojiOf(a.avatar_url),
        state,
        provider: redact(rt?.provider ?? "?"),
        machine: machineOf(rt),
        squad: squads.get(a.id)?.name ?? null,
        leader: squads.get(a.id)?.leader ?? false,
        work: work.get(a.id) ?? [],
        blocked: myBlocked,
        review: inReview.get(a.id) ?? 0,
      };
    });

    const recent = includeHistory ? await recentRuns(active) : [];
    const observedAt = new Date().toISOString();
    return {
      updatedAt: observedAt,
      demo: DEMO,
      sandbox,
      binding,
      canBind: local,
      voiceFiles: await speechPack(),
      speechReady: await speech.ready(),
      meetings: meetings.active().map(m => ({ ...m, title: redact(m.title), identifier: redact(m.identifier) })),
      partial: !DEMO || [blockedRaw, reviewRaw, doneRaw].some(page => page.partial),
      todos: todoRaw?.issues.map(({id, identifier, title, agentId, updatedAt})=>({id, identifier, title, agentId, updatedAt})) ?? null,
      todosPartial: !!todoRaw?.partial,
      // Keep task-only stages separate from notification and delivery metrics.
      taskStages: stages.flatMap(page => page.issues),
      tasksPartial: !todoRaw || [todoRaw, ...stages, blockedRaw, reviewRaw, doneRaw].some(page => page.partial),
      issues: [...blockedRaw.issues, ...reviewRaw.issues, ...doneRaw.issues],
      recent,
      historyAvailable: includeHistory,
      observedAt,
      pollSeconds: POLL_SECONDS,
      fastSeconds: FAST_SECONDS,
      machines: [...machines.values()].filter((m) => out.some((a) => a.machine === m.name)),
      agents: out,
      schedules,
    };
  }

  let snapshot = null;
  let lastError = null;
  let pollTimer = null;
  let polling = null;
  async function poll() {
    if (stopped) return;
    clearTimeout(pollTimer);
    // Uma leitura completa por vez; chamadas extras esperam a que já está rodando.
    if (polling) return polling;
    polling = (async () => {
      const startedAt = Date.now();
      try {
        const next = await buildSnapshot();
        // A leitura rápida pode ter visto uma mudança depois que esta começou: vale a mais nova.
        const cur = new Map((snapshot?.agents ?? []).map((a) => [a.id, a]));
        next.agents = next.agents.map((a) =>
          (changedAt.get(a.id) ?? 0) > startedAt && cur.has(a.id) ? { ...a, state: cur.get(a.id).state, work: cur.get(a.id).work } : a,
        );
        // Quem o painel acabou de acionar continua "chegando à mesa" até o Multica confirmar.
        applyStarting(next.agents);

        snapshot = next;
        lastError = null;

        broadcast();
      } catch {
        lastError = "工作区暂时不可用";
        console.error(lastError);
        broadcast();
      }
    })();
    await polling;
    polling = null;
    if (!stopped) pollTimer = setTimeout(poll, POLL_SECONDS * 1000);
  }

  const changedAt = new Map(); // agentId → quando a leitura rápida viu o status mudar

  // ---------- tempo real ----------
  // Navegadores ficam conectados em /api/events (SSE) e recebem o snapshot assim que muda.
  const clients = new Set();
  function officeBody() {
    if (!snapshot) return { error: lastError ?? "数据加载中" };
    const agents = wardrobe ? snapshot.agents.map(a => ({
      ...a, localWardrobe: true, style: wardrobe.get(a.id),
    })) : snapshot.agents;
    return { ...snapshot, agents, ...(conversations ? { chatEnabled: true, tasksEnabled: process.env.ATM_TASKS === "1" } : {}), stale: Boolean(lastError) };
  }
  let lastSent = "";
  function broadcast() {
    if (!snapshot) return;
    const { updatedAt, ...rest } = officeBody();
    if (!stopped && desktop) desktop({ updatedAt, ...rest });
    const sig = JSON.stringify(rest);
    if (sig === lastSent) return;
    lastSent = sig;
    const msg = `data: ${JSON.stringify({ updatedAt, ...rest })}\n\n`;
    for (const res of clients) res.write(msg);
  }
  let heartbeat;

  // Acionado pelo painel: mostra o agente trabalhando na hora (até 90 s sem confirmação).
  const starting = new Map(); // agentId → { at, until, label }
  function applyStarting(agents) {
    const now = Date.now();
    for (const a of agents) {
      const s = starting.get(a.id);
      if (!s) continue;
      if (s.until < now || (a.state === "working" && a.work.length && a.work[0].kind !== "starting")) {
        starting.delete(a.id);
        continue;
      }
      if (a.state !== "working" || !a.work.length) {
        a.state = "working";
        a.work = [{ kind: "starting", label: s.label, startedAt: new Date(s.at).toISOString() }];
      }
    }
  }
  let fastTimer = null;
  let boostUntil = 0;
  function markStarting(agentId, label = "Iniciando…") {
    if (!agentId) return;
    starting.set(agentId, { at: Date.now(), until: Date.now() + 90_000, label });
    if (snapshot) {
      snapshot = { ...snapshot, agents: snapshot.agents.map((a) => ({ ...a })) };
      applyStarting(snapshot.agents);
      broadcast();
    }
    boostUntil = Date.now() + 60_000;
    clearTimeout(fastTimer);
    fastTimer = setTimeout(fastPoll, 1000);
  }

  // Leitura rápida: `agent list` (~1-2 s). Quando alguém muda de status, busca só a tarefa dele.
  async function fastPoll() {
    if (stopped) return;
    clearTimeout(fastTimer);
    try {
      if (snapshot && !lastError) {
        const list = records(await multica(["agent", "list"]),"agents");
        const byId = new Map(list.filter((a) => !a.archived_at).map((a) => [a.id, a]));
        // Agente novo ou arquivado: a leitura completa resolve.
        if (byId.size !== snapshot.agents.length || snapshot.agents.some((a) => !byId.has(a.id))) {
          if (!polling) poll();
        } else {
          // 1º avisa a mudança de status; 2º completa com a tarefa (mais uma chamada à CLI).
          const needWork = [];
          const agents = snapshot.agents.map((a) => {
            const working = byId.get(a.id).status === "working";
            const confirmed = a.state === "working" && a.work.length > 0 && a.work[0].kind !== "starting";
            if (working !== (a.state === "working")) changedAt.set(a.id, Date.now());
            if (working) {
              if (!confirmed) needWork.push(a.id);
              return a.state === "working" ? a : { ...a, state: "working", work: [] };
            }
            if (a.state !== "working") return a;
            // Parou: volta ao estado de base (pendência > desligado > ocioso) e conta a execução de hoje.

            const offline = snapshot.machines.find((m) => m.name === a.machine)?.online === false;
            return { ...a, state: a.blocked.length ? "blocked" : offline ? "offline" : "idle", work: [] };
          });
          applyStarting(agents);
          snapshot = { ...snapshot, agents, updatedAt: new Date().toISOString() };
          broadcast();
          if (needWork.length) {
            const works = new Map(await Promise.all(needWork.map(async (id) => [id, await currentWork(id).catch(() => [])])));
            snapshot = {
              ...snapshot,
              agents: snapshot.agents.map((a) => (works.get(a.id)?.length && a.state === "working" ? { ...a, work: works.get(a.id) } : a)),
            };
            applyStarting(snapshot.agents);
            broadcast();
          }
          // Quem já está trabalhando pode pegar mais um chat/tarefa em paralelo:
          // relê as execuções de até 6 agentes por ciclo, a cada ~12 s cada.
          const stale = snapshot.agents
            .filter((a) => a.state === "working" && !needWork.includes(a.id) && Date.now() - (workAt.get(a.id) ?? 0) > 12_000)
            .slice(0, 6);
          if (stale.length) {
            const fresh = new Map(await Promise.all(stale.map(async (a) => [a.id, await currentWork(a.id).catch(() => null)])));
            snapshot = {
              ...snapshot,
              agents: snapshot.agents.map((a) => (fresh.get(a.id)?.length && a.state === "working" ? { ...a, work: fresh.get(a.id) } : a)),
            };
            broadcast();
          }
        }
      }
    } catch {
      console.error("状态刷新失败");
    }
    // Logo depois de uma ação pelo painel lê a cada 1,5 s; no resto do tempo, FAST_SECONDS.
    if (!stopped) fastTimer = setTimeout(fastPoll, Date.now() < boostUntil ? 1500 : FAST_SECONDS * 1000);
  }

  // Depois de uma escrita pelo painel: esquece os caches e relê o Multica já.
  function refreshNow() {
    triggerCache.clear();
    lastRunCache.clear();
    squadCache.at = 0;
    boostUntil = Date.now() + 30_000;
    return poll();
  }
  function onStart(agentId, label) {
    markStarting(agentId, label);
  }
  // Disparo de tarefa agendada: o agente vem do snapshot.
  function onScheduleStart(scheduleId) {
    const s = snapshot?.schedules.find((x) => x.id === scheduleId);
    if (s?.agentId) markStarting(s.agentId, `⏰ ${s.title}`);
  }
  const meetings = createMeetings({ multica, file: MEETING_FILE, onStart, onChange: refreshNow, initial: DEMO ? demoMeetings() : [] });
  if (!DEMO && !sandbox && !local) await meetings.load();
  const history = createHistory({ multica, redact, getSnapshot: () => snapshot });
  const handleActions = createActions({ multica, redact, onChange: refreshNow, onStart, onScheduleStart, acks, looks, meetings, history, manage: createManage({ multica, redact }), demo: DEMO });
  if (!DEMO && !sandbox && !local) await acks.load();

  const desk = selection && localDesk(selection, officeBody, refreshNow, () => !stopped, nativeChat);
  // A pending switch builds an isolated first snapshot before any timers run.
  return {
    desk,
    scope: binding?.scope ?? "",
    get snapshot() { return snapshot; },
    clients, officeBody, handleActions, conversations, speech, wardrobe, broadcast,
    async prepare() { snapshot = await buildSnapshot(); },
    start() {
      if (snapshot && desktop) desktop(officeBody());
      heartbeat = setInterval(() => {
        for (const res of clients) res.write(": ping\n\n");
      }, 25_000).unref();
      if (!snapshot) return poll().then(fastPoll);
      pollTimer = setTimeout(poll, POLL_SECONDS * 1000);
      fastTimer = setTimeout(fastPoll, FAST_SECONDS * 1000);
    },
    stop() {
      stopped = true;
      clearTimeout(pollTimer);
      clearTimeout(fastTimer);
      clearInterval(heartbeat);
      for (const res of clients) res.end("event: workspace\ndata: changed\n\n");
      clients.clear();
    },
  };
}

const picker = local ? localWorkspaces(createOffice) : null;
const pinned = local ? null : await createOffice();
if (picker) await picker.initialize();
// The offline demo announces readiness only once its first snapshot is available.
else if (demoMode) await pinned.prepare();

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".jpg": "image/jpeg",
  ".vrm": "model/gltf-binary",
  ".glb": "model/gltf-binary",
  ".txt": "text/plain; charset=utf-8",
};

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  // Nada deste site deve aparecer em buscadores.
  res.setHeader("X-Robots-Tag", ROBOTS);
  if (picker) {
    res.setHeader("Content-Security-Policy", "frame-ancestors 'self'");
    const host = "127.0.0.1:" + req.socket.localPort;
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== "http://" + host))
      return res.writeHead(403).end();
    if (url.pathname === "/api/desk" && picker.office.desk) return picker.office.desk(req, res);
    if (url.pathname === "/api/workspaces") return picker.handle(req, res);
  }
  const { snapshot, clients, officeBody, handleActions, conversations, speech, wardrobe, broadcast } = pinned ?? picker.office;
  const session = ["/api/login", "/api/logout"].includes(url.pathname);
  if (req.method === "POST" && url.pathname === "/api/speech") {
    if (handleActions.enabled && !handleActions.sessionOk(req)) return res.writeHead(401).end();
    try { await speech.handle(req, res, officeBody()); }
    catch { if (!res.headersSent) res.writeHead(400).end(); }
    return;
  }
  if (conversations && req.method === "POST" && url.pathname === "/api/sandbox-chat") {
    if (!handleActions.sessionOk(req)) return res.writeHead(401).end();
    try { await conversations(req, res, officeBody()); }
    catch { if (!res.headersSent) res.writeHead(400).end(); }
    return;
  }
  if (wardrobe && req.method === "PUT" && url.pathname === "/api/local-portrait") {
    if (!handleActions.sessionOk(req)) return res.writeHead(401).end();
    try {
      if (await savePortrait(req, res, wardrobe, snapshot?.agents ?? [])) broadcast();
    } catch {
      if (!res.headersSent) res.writeHead(400).end();
    }
    return;
  }
  if (!["GET", "HEAD"].includes(req.method) && !(session && req.method === "POST")) {
    res.writeHead(405, { Allow: "GET, HEAD", "content-type": "application/json" });
    return res.end(JSON.stringify({ error: "只读模式" }));
  }
  if (url.pathname === "/robots.txt") {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    return res.end("User-agent: *\nDisallow: /\n");
  }
  // Site inteiro atrás de senha: sem sessão, só a tela de login e as rotas de login.
  if (handleActions.enabled && !handleActions.sessionOk(req)) {
    if (["/api/login", "/api/me", "/api/logout"].includes(url.pathname)) {
      if (await handleActions(req, res, url)) return;
    }
    if (url.pathname.startsWith("/brand/") && /\.(png|jpg|svg)$/.test(url.pathname)) {
      try {
        const body = await readFile(join(PUBLIC_DIR, normalize(url.pathname.slice(1))));
        res.writeHead(200, { "content-type": TYPES[extname(url.pathname)], "cache-control": "public, max-age=86400" });
        return res.end(body);
      } catch {
        return res.writeHead(404).end();
      }
    }
    if (url.pathname.startsWith("/api/")) {
      res.writeHead(401, { "content-type": "application/json", "cache-control": "no-store" });
      return res.end(JSON.stringify({ error: "Faça login." }));
    }
    if (/\.(js|css|png|jpg|svg|json|map|glb|vrm)$/.test(url.pathname)) return res.writeHead(401).end();
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    return res.end(brand(await readFile(LOGIN_PAGE), "login.html"));
  }
  if (url.pathname === "/login") {
    res.writeHead(302, { location: "/" });
    return res.end();
  }
  if (url.pathname === "/api/office") {
    res.writeHead(snapshot ? 200 : 503, { "content-type": "application/json", "cache-control": "no-store" });
    // O visual vem do arquivo na hora (não espera a próxima leitura do Multica).
    return res.end(JSON.stringify(officeBody()));
  }
  if (url.pathname === "/api/events") {
    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    });
    res.write("retry: 3000\n\n");
    if (snapshot) res.write(`data: ${JSON.stringify(officeBody())}\n\n`);
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    if ((session || url.pathname === "/api/me") && await handleActions(req, res, url)) return;
    return res.writeHead(403).end();
  }
  const rel = normalize(url.pathname === "/" ? "index.html" : url.pathname.slice(1));
  if (rel.startsWith("..")) return res.writeHead(400).end();
  try {
    const vendor = rel === "@pixiv/three-vrm/lib/three-vrm.module.min.js" || /^three\/(build|examples\/jsm)\/[\w./-]+\.js$/.test(rel);
    const body = vendor
      ? await readFile(join(PUBLIC_DIR, "../node_modules", rel))
      : brand(await readFile(join(PUBLIC_DIR, rel)), rel);
    const longCache = /^(models|brand)[\\/]/.test(rel);
    res.writeHead(200, { "content-type": TYPES[extname(rel)] ?? "application/octet-stream", "cache-control": longCache ? "private, max-age=604800" : "no-cache" });
    res.end(body);
  } catch {
    res.writeHead(404).end("não encontrado");
  }
}).listen(PORT, HOST, function () {
  console.log(`Escritório de Agentes em http://${HOST}:${this.address().port} (status a cada ${FAST_SECONDS}s, completo a cada ${POLL_SECONDS}s)${local ? " · Local · read-only by default" : demoMode ? " · MODO DEMONSTRAÇÃO" : ""}`);
  pinned?.start();
});
