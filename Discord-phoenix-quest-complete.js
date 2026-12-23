// @name QUEST
// @description  auto-accept and auto-complete for Discord quests (including 700 Orbs) in Discord Phoenix
// @version 1.0.0
// @author local **lovelycrxshxツ**
// @permissions gateway discord

const SUPPORTED_TASKS = [
  "WATCH_VIDEO",
  "WATCH_VIDEO_ON_MOBILE",
  "PLAY_ON_DESKTOP",
  "STREAM_ON_DESKTOP",
  "PLAY_ON_CONSOLE",
  "STREAM_ON_CONSOLE",
  "PLAY_ACTIVITY",
  "PLAY_ON_XBOX",
  "ACHIEVEMENT_IN_ACTIVITY"
];

const ENROLL_LOCATION = 11;
const ENROLL_BODIES = [
  { location: ENROLL_LOCATION, is_targeted: false, metadata_raw: null, metadata_sealed: null },
  { location: ENROLL_LOCATION, is_targeted: false, metadata_raw: null },
  { location: ENROLL_LOCATION },
  {}
];

const DESKTOP_SUPER_PROPERTIES =
  "eyJvcyI6IldpbmRvd3MiLCJicm93c2VyIjoiRGlzY29yZCBDbGllbnQiLCJyZWxlYXNlX2NoYW5uZWwiOiJzdGFibGUiLCJjbGllbnRfdmVyc2lvbiI6IjEuMC45MjE1Iiwib3NfdmVyc2lvbiI6IjEwLjAuMTkwNDUiLCJvc19hcmNoIjoieDY0IiwiYXBwX2FyY2giOiJ4NjQiLCJzeXN0ZW1fbG9jYWxlIjoiZW4tVVMiLCJoYXNfY2xpZW50X21vZHMiOmZhbHNlLCJjbGllbnRfbGF1bmNoX2lkIjoiMGQyYjZhNGUtOWExYy00ZjNiLThmMmEtNWM3ZDFlNmIzYTkwIiwiYnJvd3Nlcl91c2VyX2FnZW50IjoiTW96aWxsYS81LjAgKFdpbmRvd3MgTlQgMTAuMDsgV2luNjQ7IHg2NCkgQXBwbGVXZWJLaXQvNTM3LjM2IChLSFRNTCwgbGlrZSBHZWNrbykgZGlzY29yZC8xLjAuOTIxNSBDaHJvbWUvMTM4LjAuNzIwNC4yNTEgRWxlY3Ryb24vMzcuNi4wIFNhZmFyaS81MzcuMzYiLCJicm93c2VyX3ZlcnNpb24iOiIzNy42LjAiLCJvc19zZGtfdmVyc2lvbiI6IjE5MDQ1IiwiY2xpZW50X2J1aWxkX251bWJlciI6NDcxMDkxLCJuYXRpdmVfYnVpbGRfbnVtYmVyIjo3MjE4NiwiY2xpZW50X2V2ZW50X3NvdXJjZSI6bnVsbH0=";
const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9215 Chrome/138.0.7204.251 Electron/37.6.0 Safari/537.36";

const MIN_POST_GAP_MS = 180;
// Turbo pacing: probe beats are fast so we learn how the server credits progress.
const TURBO_BEAT_MS = 1000;
const VIDEO_SPEED = 7;    // seconds of video per real second while catching up
const VIDEO_LEEWAY = 10;  // seconds ahead of real time the server tolerates
const ENROLL_429_RETRIES = 2;

let isRunning = false;
let cancelled = false;
let lastPostAt = 0;
let rateLimitedUntil = 0;
let postChain = Promise.resolve();

function logMsg(msg) {
  if (typeof phoenix !== "undefined" && typeof phoenix.log === "function") {
    phoenix.log(msg);
  } else if (typeof console !== "undefined" && typeof console.info === "function") {
    console.info("[QUEST]", msg);
  }
}

function toastMsg(msg) {
  if (typeof phoenix !== "undefined" && phoenix.ui && typeof phoenix.ui.toast === "function") {
    phoenix.ui.toast(msg);
  }
}

function sleep(ms) {
  const clamped = Math.max(0, Math.min(Number(ms) || 0, 3600000));
  if (typeof phoenix !== "undefined" && typeof phoenix.sleep === "function") {
    return phoenix.sleep(clamped);
  }
  if (typeof setTimeout === "function") {
    return new Promise((resolve) => setTimeout(resolve, clamped));
  }
  return eventWait(clamped);
}

// QuickJS (Phoenix's engine) has no timers. Long waits ride an event-driven clock:
// Discord streams gateway events (presences, typing, messages...) all the time and
// every event resolves any pending wait whose deadline has passed.
const _waiters = [];
let _clockReady = false;
function ensureEventClock() {
  if (_clockReady) return;
  _clockReady = true;
  try {
    const tick = () => {
      if (!_waiters.length) return;
      const now = Date.now();
      const due = _waiters.filter((w) => w.at <= now);
      if (!due.length) return;
      for (let i = _waiters.length - 1; i >= 0; i--) {
        if (_waiters[i].at <= now) _waiters.splice(i, 1);
      }
      for (const w of due) w.resolve();
    };
    for (const key of Object.keys((typeof phoenix !== "undefined" && phoenix.gateway) || {})) {
      const point = phoenix.gateway[key];
      if (!point) continue;
      try { phoenix.on(point, tick); } catch (_) {}
    }
  } catch (_) {}
}
function eventWait(ms) {
  ensureEventClock();
  return new Promise((resolve) => _waiters.push({ at: Date.now() + ms, resolve }));
}

function defineSettingsSafe() {
  if (typeof phoenix !== "undefined" && phoenix.settings && typeof phoenix.settings.define === "function") {
    return phoenix.settings.define({
      autoAccept: {
        type: "switch",
        title: "Auto accept quests",
        description: "Enroll in eligible quests before running",
        default: true
      },
      parallel: {
        type: "switch",
        title: "Parallel processing",
        description: "Run all pending quests at the same time",
        default: true
      },
      beatIntervalMs: {
        type: "number",
        title: "Steady heartbeat interval (ms)",
        description: "Used when the server time-gates a quest. Turbo probes at ~1s first and runs as fast as the server credits",
        default: 20000
      },
      maxStallBeats: {
        type: "number",
        title: "Max stall beats",
        description: "Stop a heartbeat quest if progress does not advance after this many beats",
        default: 6
      }
    });
  }
  return { autoAccept: true, parallel: true, beatIntervalMs: 20000, maxStallBeats: 6 };
}

const settings = defineSettingsSafe();

function parseJsonSafe(val) {
  if (typeof val !== "string") return val;
  try {
    return JSON.parse(val);
  } catch (_) {
    return null;
  }
}

async function unwrapResponse(res) {
  if (!res) return { status: 0, body: null };
  const status = res.status ?? (res.ok === false ? 500 : 200);

  if (typeof res.json === "function") {
    try {
      const jsonVal = await res.json();
      return { status, body: parseJsonSafe(jsonVal) };
    } catch (_) {}
  }

  const candidate = res.body ?? res.data ?? res.json ?? res;
  const parsed = parseJsonSafe(candidate);
  if (parsed && typeof parsed === "object" && (parsed.quests || parsed.data || parsed.body)) {
    return { status, body: parsed.body ?? parsed.data ?? parsed };
  }
  return { status, body: parsed };
}

function getConfig(quest) {
  return quest?.config ?? {};
}

function getQuestName(quest) {
  const cfg = getConfig(quest);
  return cfg?.messages?.quest_name ?? cfg?.messages?.questName ?? quest?.id ?? "Unknown Quest";
}

function getStartsAt(quest) {
  const cfg = getConfig(quest);
  const raw = cfg.starts_at ?? cfg.startsAt ?? 0;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function getExpiresAt(quest) {
  const cfg = getConfig(quest);
  const raw = cfg.expires_at ?? cfg.expiresAt ?? null;
  if (!raw) return Infinity;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : Infinity;
}

function getTasks(quest) {
  const cfg = getConfig(quest);
  const tc = cfg.task_config_v2 ?? cfg.task_config ?? cfg.taskConfigV2 ?? cfg.taskConfig ?? {};
  return tc?.tasks ?? {};
}

function unwrapUserStatus(obj) {
  if (!obj) return {};
  return obj.user_status ?? obj.userStatus ?? obj;
}

function getUserStatus(quest) {
  return unwrapUserStatus(quest?.user_status ?? quest?.userStatus ?? {});
}

function isEnrolled(quest) {
  const u = getUserStatus(quest);
  return Boolean(u.enrolled_at ?? u.enrolledAt);
}

function isCompleted(quest) {
  const u = getUserStatus(quest);
  return Boolean(u.completed_at ?? u.completedAt);
}

function parseTaskProgress(body, taskType) {
  const u = unwrapUserStatus(body);
  const candidates = [
    body?.progress?.[taskType]?.value,
    u?.progress?.[taskType]?.value,
    u?.stream_progress_seconds,
    u?.streamProgressSeconds,
    body?.stream_progress_seconds,
    body?.streamProgressSeconds
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function parseRetryAfterMs(errOrRes, resBody) {
  const candidates = [
    errOrRes?.retryAfter,
    errOrRes?.retry_after,
    errOrRes?.body?.retry_after,
    resBody?.retry_after
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return Math.min(Math.ceil(n * 1000), 60000);
  }
  return 5000;
}

function desktopHeaders() {
  return {
    "X-Super-Properties": DESKTOP_SUPER_PROPERTIES,
    "X-Discord-Locale": "en-US",
    "User-Agent": DESKTOP_UA
  };
}

async function apiRequest(method, path, body = undefined, headers = undefined) {
  const discord = phoenix?.discord;
  if (!discord) throw new Error("phoenix.discord is unavailable.");
  const upper = String(method).toUpperCase();

  let raw;
  if (headers && typeof discord.request === "function") {
    try {
      raw = await discord.request({ method: upper, path, url: path, body, headers });
    } catch (_) {
      raw = await discord.request(upper, path, body, headers);
    }
  } else if (upper === "GET" && typeof discord.get === "function") {
    raw = await discord.get(path);
  } else if (upper === "POST" && typeof discord.post === "function") {
    raw = await discord.post(path, body);
  } else if (typeof discord.request === "function") {
    try {
      raw = await discord.request(upper, path, body);
    } catch (_) {
      raw = await discord.request({ method: upper, path, url: path, body });
    }
  } else {
    throw new Error("No usable method on phoenix.discord.");
  }

  return unwrapResponse(raw);
}

function pacedPost(url, body, headers = undefined) {
  const job = postChain.then(async () => {
    while (!cancelled && Date.now() < rateLimitedUntil) {
      await sleep(Math.min(rateLimitedUntil - Date.now(), 1000));
    }
    const wait = lastPostAt + MIN_POST_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastPostAt = Date.now();

    try {
      const res = await apiRequest("POST", url, body, headers);
      if (res?.status === 429) {
        const retryMs = parseRetryAfterMs(res, res?.body);
        rateLimitedUntil = Math.max(rateLimitedUntil, Date.now() + Math.min(retryMs, 30000));
      }
      return res;
    } catch (err) {
      const status = err?.status ?? err?.statusCode;
      if (status === 429) {
        const retryMs = parseRetryAfterMs(err, parseJsonSafe(err?.body));
        rateLimitedUntil = Math.max(rateLimitedUntil, Date.now() + Math.min(retryMs, 30000));
      }
      throw err;
    }
  });
  postChain = job.catch(() => {});
  return job;
}

function extractQuestArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.quests)) return raw.quests;
  if (raw.quests && typeof raw.quests.values === "function") return [...raw.quests.values()];
  if (raw.quests && typeof raw.quests === "object") return Object.values(raw.quests);
  if (raw.data && Array.isArray(raw.data.quests)) return raw.data.quests;
  return [];
}

async function fetchQuests() {
  const merged = new Map();
  try {
    const res = await apiRequest("GET", "/quests/@me");
    for (const q of extractQuestArray(res?.body)) {
      if (q?.id) merged.set(q.id, q);
    }
  } catch (err) {
    logMsg(`GET /quests/@me failed (${err?.message ?? err})`);
  }
  return [...merged.values()];
}

async function tryEnroll(quest) {
  const name = getQuestName(quest);
  for (const body of ENROLL_BODIES) {
    let rlRetries = 0;
    while (!cancelled) {
      const pause = Math.max(0, rateLimitedUntil - Date.now());
      if (pause > 0) await sleep(Math.min(pause, 1000));

      try {
        const res = await apiRequest("POST", `/quests/${quest.id}/enroll`, body);
        const resBody = res?.body;
        const status = res?.status ?? 200;
        if ((status >= 200 && status < 300) || resBody?.enrolled_at || resBody?.enrolledAt) {
          logMsg(`Enrolled in "${name}"`);
          return { ok: true, body: resBody ?? null };
        }
        if (status === 429) {
          if (rlRetries >= ENROLL_429_RETRIES) return { ok: false, rateLimited: true };
          rlRetries++;
          const wait = parseRetryAfterMs(res, resBody);
          rateLimitedUntil = Date.now() + wait;
          logMsg(`429 on "${name}" during enroll - pausing ${Math.round(wait / 1000)}s`);
          continue;
        }
        if (status === 400 || status === 404) break;
        return { ok: false, status };
      } catch (err) {
        const status = err?.status ?? err?.statusCode;
        if (status === 429) {
          if (rlRetries >= ENROLL_429_RETRIES) return { ok: false, rateLimited: true };
          rlRetries++;
          const wait = parseRetryAfterMs(err, parseJsonSafe(err?.body));
          rateLimitedUntil = Date.now() + wait;
          continue;
        }
        if (status && status !== 400 && status !== 404) return { ok: false, status };
        break;
      }
    }
  }
  return { ok: false };
}

function initializeQuestState(quest) {
  const tasks = getTasks(quest);
  const taskType = SUPPORTED_TASKS.find((t) => tasks[t] != null) ?? Object.keys(tasks)[0] ?? null;
  if (!taskType) return null;

  const taskData = tasks[taskType] ?? {};
  const target = Number(taskData?.target ?? taskData?.seconds_needed ?? 0);
  const u = getUserStatus(quest);
  const progress = Number(
    u?.progress?.[taskType]?.value ??
    u?.stream_progress_seconds ??
    u?.streamProgressSeconds ??
    0
  );

  const cfg = getConfig(quest);
  return {
    id: quest.id,
    name: getQuestName(quest),
    taskType,
    target,
    progress: Number.isFinite(progress) ? progress : 0,
    completed: target > 0 && progress >= target,
    applicationId: taskData?.applications?.[0]?.id ?? cfg?.application?.id ?? null,
    enrolledMs: Date.parse(u?.enrolled_at ?? u?.enrolledAt ?? "") || Date.now(),
    stallBeats: 0,
    useDesktopHeaders: false
  };
}

async function runVideoQuest(state) {
  // The server accepts a video timestamp up to seconds-since-enrollment (+ leeway),
  // so a quest accepted a while ago posts straight to its end - "catch up using the
  // time elapsed since you enrolled". Fresh enrollments step forward at VIDEO_SPEED
  // per real second up to the same ceiling.
  const enrolledMs = Number(state.enrolledMs) || Date.now();
  let speed = VIDEO_SPEED;
  let catchup = true;

  while (!cancelled && !state.completed) {
    const elapsedSec = (Date.now() - enrolledMs) / 1000;
    const ceiling = Math.min(state.target, Math.floor(elapsedSec + VIDEO_LEEWAY));
    // catch-up: post straight to the ceiling (the server allows the timestamp up to
    // seconds-since-enrollment + leeway). If the server clamps us back, drop to a
    // slow crawl from where it put us.
    const jump = Math.min(state.target, ceiling);
    const crawl = Math.max(state.progress, Math.min(state.target, Math.min(state.progress + speed, ceiling)));
    const nextTime = catchup ? Math.max(state.progress, jump) : crawl;

    if (nextTime <= state.progress) {
      // caught up with the ceiling - wait for real time to pass
      await sleep(1000);
      continue;
    }

    try {
      const res = await pacedPost(`/quests/${state.id}/video-progress`, { timestamp: nextTime });
      const body = res?.body ?? {};
      const u = unwrapUserStatus(body);
      const parsed = parseTaskProgress(body, "WATCH_VIDEO");
      const completedAt = body.completed_at ?? u.completed_at ?? body.completedAt ?? u.completedAt ?? null;

      if (parsed != null && parsed < nextTime - 2 && completedAt == null) {
        // the server clamped the jump - it time-gates; crawl forward instead
        catchup = false;
        speed = 1;
        state.progress = Math.max(state.progress, parsed);
        logMsg(`[VIDEO] "${state.name}": server clamped the jump (credited ${Math.floor(parsed)}s) - watching at real speed.`);
      } else {
        state.progress = Math.max(state.progress, Number.isFinite(parsed) ? parsed : nextTime);
      }
      logMsg(`[VIDEO] "${state.name}": ${Math.floor(state.progress)}/${state.target}s`);
      updateQuestRow(state);

      if (completedAt != null || state.progress >= state.target) {
        state.completed = true;
        await pacedPost(`/quests/${state.id}/video-progress`, { timestamp: state.target });
        logMsg(`Completed video quest: "${state.name}"`);
        updateQuestRow(state);
        return;
      }
    } catch (err) {
      catchup = false;
      speed = 1; // the server refused the jump - creep forward instead
      logMsg(`[VIDEO] "${state.name}": request failed (${err?.message ?? err}) - stepping slowly.`);
    }
    await sleep(1000 + Math.random() * 500);
  }
}

async function runHeartbeatQuest(state, intervalMs, maxStallBeats) {
  // Adaptive pacing ("turbo"): probe beats measure how the server credits progress,
  // then run as fast as it allows. A flat chunk per beat means fast beats finish
  // early; credit that tracks real time means Discord time-gates the quest and no
  // client can beat the clock - relax to the steady interval and say so.
  let beatMs = TURBO_BEAT_MS;
  let probeLeft = 3;
  let lastBeatAt = 0;
  let lastCredit = state.progress;

  while (!cancelled && !state.completed) {
    const body = { terminal: false };
    if (state.applicationId) body.application_id = state.applicationId;

    let res;
    try {
      res = await pacedPost(
        `/quests/${state.id}/heartbeat`,
        body,
        state.useDesktopHeaders ? desktopHeaders() : undefined
      );
    } catch (err) {
      if (state.useDesktopHeaders) {
        res = await pacedPost(`/quests/${state.id}/heartbeat`, body);
      } else {
        throw err;
      }
    }

    const parsed = parseTaskProgress(res?.body ?? {}, state.taskType);
    const now = Date.now();
    const deltaReal = lastBeatAt > 0 ? (now - lastBeatAt) / 1000 : 0;
    const serverProgress = parsed ?? state.progress;
    const deltaCredit = serverProgress - lastCredit;

    if (serverProgress <= state.progress) {
      state.stallBeats++;
      if (state.stallBeats === 2 && !state.useDesktopHeaders) {
        state.useDesktopHeaders = true;
        logMsg(`No progress on "${state.name}" - escalating to desktop headers.`);
      }
      if (state.stallBeats >= maxStallBeats) {
        logMsg(`Stalled on "${state.name}" [${state.taskType}] after ${maxStallBeats} beats.`);
        updateQuestRow(state, "no progress");
        return;
      }
    } else {
      state.stallBeats = 0;
    }

    // Learn the crediting model from the first few measured beats.
    if (probeLeft > 0 && parsed != null && deltaReal > 0.2 && serverProgress > state.progress) {
      probeLeft--;
      if (deltaCredit >= Math.max(deltaReal * 2, 15)) {
        // flat chunk per beat - keep beating fast
        if (probeLeft === 2) {
          logMsg(`Turbo: "${state.name}" credits ~${Math.round(deltaCredit)}s per beat - running fast.`);
          setStatus(`Turbo active - quest credits per beat, finishing early.`);
        }
      } else if (deltaCredit <= deltaReal + 3) {
        // tracks real time - server time-gate, relax to the steady interval
        probeLeft = 0;
        beatMs = Math.max(1000, intervalMs);
        const mins = Math.ceil((state.target - serverProgress) / 60);
        logMsg(`Server time-gates "${state.name}" (~${Math.round(deltaCredit)}s credit per ${deltaReal.toFixed(1)}s real) - steady pace, ~${mins} min to go.`);
        setStatus(`Server time-gates play quests - ~${mins} min to go (Discord's floor; parallel runs them together).`);
      }
    }

    state.progress = serverProgress;
    lastCredit = serverProgress;
    lastBeatAt = now;
    logMsg(`[HEARTBEAT] "${state.name}": ${Math.floor(state.progress)}/${state.target}s`);
    updateQuestRow(state);

    if (state.progress >= state.target) {
      const finalBody = { terminal: true };
      if (state.applicationId) finalBody.application_id = state.applicationId;
      await pacedPost(
        `/quests/${state.id}/heartbeat`,
        finalBody,
        state.useDesktopHeaders ? desktopHeaders() : undefined
      );
      state.completed = true;
      logMsg(`Completed quest: "${state.name}"`);
      updateQuestRow(state);
      return;
    }

    await sleep(beatMs + Math.random() * (beatMs > 5000 ? 2000 : 300));
  }
}

async function executeQuest(state, intervalMs, maxStallBeats) {
  try {
    if (state.taskType.startsWith("WATCH_VIDEO")) {
      await runVideoQuest(state);
    } else {
      await runHeartbeatQuest(state, intervalMs, maxStallBeats);
    }
  } catch (err) {
    logMsg(`Error on "${state.name}": ${err?.message ?? err}`);
    updateQuestRow(state, "error");
  }
}

async function runQuestPass() {
  if (isRunning) {
    toastMsg("Quest runner is already active.");
    return;
  }

  isRunning = true;
  cancelled = false;
  openPanel();
  setButtonRunning(true);
  setStatus("Starting quest pass...");
  try {
    const parallel = Boolean(settings.parallel);
    const autoAccept = Boolean(settings.autoAccept);
    const intervalMs = Math.max(1000, Number(settings.beatIntervalMs) || 20000);
    const maxStallBeats = Math.max(1, Number(settings.maxStallBeats) || 6);

    logMsg(`Starting 1-click quest pass (autoAccept=${autoAccept}, parallel=${parallel})`);
    const allQuests = await fetchQuests();
    const now = Date.now();
    logMsg(`Fetched ${allQuests.length} quest(s)`);

    if (autoAccept && !cancelled) {
      const unaccepted = allQuests.filter((q) => {
        const tasks = getTasks(q);
        return !isEnrolled(q) && !isCompleted(q) && getExpiresAt(q) > now && Object.keys(tasks).length > 0;
      });

      logMsg(`Auto-accept: attempting ${unaccepted.length} unaccepted quest(s)`);
      for (const q of unaccepted) {
        if (cancelled) break;
        const result = await tryEnroll(q);
        if (result.ok) {
          q.user_status = result.body ?? { enrolled_at: new Date().toISOString() };
        } else if (result.rateLimited) {
          logMsg("Rate limited during auto-accept - continuing with accepted quests.");
          break;
        }
        await sleep(700 + Math.random() * 600);
      }
    }

    const active = allQuests
      .filter((q) => {
        const tasks = getTasks(q);
        const ok = isEnrolled(q) && !isCompleted(q) && getExpiresAt(q) > now && Object.keys(tasks).length > 0;
        if (!ok) {
          logMsg(
            `Skip "${getQuestName(q)}" [tasks=${Object.keys(tasks).join("+") || "none"}] enrolled=${isEnrolled(q)} completed=${isCompleted(q)} exp=${getExpiresAt(q) <= now}`
          );
        }
        return ok;
      })
      .map(initializeQuestState)
      .filter((s) => s && !s.completed);

    if (!active.length) {
      toastMsg("No pending supported quests found - check logs.");
      setStatus("No pending supported quests found.");
      renderQuestRows([]);
      return;
    }

    toastMsg(`Running ${active.length} quest(s)...`);
    renderQuestRows(active);
    setStatus(`Running ${active.length} quest(s)...`);
    if (parallel) {
      await Promise.all(active.map((s) => executeQuest(s, intervalMs, maxStallBeats)));
    } else {
      for (const s of active) {
        if (cancelled) break;
        await executeQuest(s, intervalMs, maxStallBeats);
      }
    }
    if (!cancelled) {
      toastMsg(`Finished ${active.length} quest(s)!`);
      setStatus(`Finished ${active.length} quest(s)!`);
    }
  } catch (err) {
    logMsg(`Quest pass failed: ${err?.message ?? err}`);
    toastMsg("Quest pass error - check plugin logs.");
    setStatus("Quest pass error - check plugin logs.");
  } finally {
    isRunning = false;
    setButtonRunning(false);
    if (cancelled) setStatus("Stopped.");
  }
}


// ------------------------------------------------------------------
// UI through phoenix.ui - Phoenix is a native client (QuickJS sandbox):
// there is NO DOM, so the button and panel come from the plugin API.
// Button: trophy in the channel toolbar + "Running Quests" in the server
// list + text button by the chat bar. Panel: draggable floating card.
// ------------------------------------------------------------------
const UI_VERSION = "1.0.0";
const isMobileUI = (typeof phoenix !== "undefined" && (phoenix.platform === "android" || phoenix.platform === "ios"));
const UI_ICON = isMobileUI ? "res://ic_mana_checkmark_large" : "res://ic_mana_trophy";
const TINT_ON = 4283983346;   // Discord blurple
const TINT_STOP = 4290566650; // amber

let panelHandle = null;
let headerBtn = null;
let composerBtn = null;
let serverBtn = null;
let lastStates = [];
let lastStatusText = "Idle. Press Running Quests to accept and complete quests.";

function fmtStateLine(state) {
  let mark = "-";
  let tail = `${Math.floor(state.progress)}/${state.target}`;
  if (state._uiOverride === "no progress") { mark = "o"; tail = "no progress"; }
  else if (state._uiOverride === "error") { mark = "!"; tail = "error"; }
  else if (state.completed) { mark = "x"; tail = "Done"; }
  else mark = ">";
  return `${mark} ${state.name} - ${tail}`;
}

function panelSections() {
  const lines = lastStates.length
    ? lastStates.map(fmtStateLine).join("\n")
    : "No quests loaded yet.";
  return [
    {
      type: "text",
      title: `Quests (${lastStates.length})`,
      text: lines
    },
    {
      type: "buttons",
      buttons: [
        {
          label: isRunning ? "Stop" : "Run",
          primary: !isRunning,
          danger: isRunning,
          onPress: () => toggleRun()
        },
        {
          label: "Reopen",
          onPress: () => { try { if (panelHandle) panelHandle.minimize(false); } catch (_) {} }
        }
      ]
    },
    { type: "text", text: lastStatusText }
  ];
}

function openPanel() {
  try {
    const uiApi = (typeof phoenix !== "undefined" && phoenix.ui) || null;
    if (!uiApi || typeof uiApi.showFloatingPanel !== "function") return;
    if (panelHandle) {
      try {
        if (panelHandle.update({ sections: panelSections() })) {
          try { panelHandle.minimize(false); } catch (_) {}
          return;
        }
      } catch (_) {}
      panelHandle = null;
    }
    const pos = {};
    try {
      const ws = typeof uiApi.windowSize === "function" ? uiApi.windowSize() : null;
      if (ws && Number.isFinite(ws.width) && Number.isFinite(ws.height)) {
        pos.x = Math.max(20, ws.width - 370);
        pos.y = Math.max(60, ws.height - 560);
      }
    } catch (_) {}
    panelHandle = uiApi.showFloatingPanel({
      title: "Quest Auto Complete",
      sections: panelSections(),
      width: 340,
      ...pos,
      header: [{ type: "badge", text: "Quests", color: TINT_ON }]
    });
    logMsg("Quest panel opened.");
  } catch (err) {
    logMsg(`Quest panel failed: ${err?.message ?? err}`);
  }
}

function refreshPanel() {
  if (!panelHandle) return;
  try {
    const ok = panelHandle.update({ sections: panelSections() });
    if (!ok) panelHandle = null;
  } catch (_) {}
}

function renderQuestRows(states) {
  lastStates = states || [];
  for (const s of lastStates) {
    if (s._uiOverride == null && !s.completed) s._uiRunning = true;
  }
  refreshPanel();
}

function updateQuestRow(state, override) {
  state._uiOverride = override || null;
  state._uiRunning = !state.completed && !override;
  refreshPanel();
}

function setStatus(text) {
  lastStatusText = text;
  refreshPanel();
}

function setButtonRunning(running) {
  const label = running ? "Stop" : "Running Quests";
  try { if (headerBtn) headerBtn.update({ label }); } catch (_) {}
  try { if (composerBtn) composerBtn.update({ label, tint: running ? TINT_STOP : TINT_ON }); } catch (_) {}
  try { if (serverBtn) serverBtn.update({ label }); } catch (_) {}
  try {
    if (panelHandle) {
      panelHandle.setHeader([{ type: "badge", text: running ? "Running" : "Idle", color: running ? TINT_STOP : TINT_ON }]);
    }
  } catch (_) {}
}

function toggleRun() {
  if (isRunning) {
    cancelled = true;
    toastMsg("Stopping after current step...");
    setStatus("Stopping...");
    return;
  }
  openPanel();
  void runQuestPass();
}

function registerUi() {
  const uiApi = (typeof phoenix !== "undefined" && phoenix.ui) || null;
  if (!uiApi) {
    logMsg("phoenix.ui unavailable - button not added.");
    return;
  }
  // 1) trophy button in the channel toolbar (tooltip "Running Quests")
  try {
    if (typeof uiApi.addHeaderButton === "function") {
      headerBtn = uiApi.addHeaderButton({ icon: UI_ICON, label: "Running Quests", onPress: () => toggleRun() });
      logMsg("Header button added.");
    }
  } catch (err) { logMsg(`Header button failed: ${err?.message ?? err}`); }

  // 2) "Running Quests" button in the server list, under Home (desktop)
  try {
    if (typeof uiApi.addServerListButton === "function") {
      serverBtn = uiApi.addServerListButton({ label: "Running Quests", onPress: () => toggleRun() });
      logMsg("Server-list button added.");
    }
  } catch (err) { logMsg(`Server-list button failed: ${err?.message ?? err}`); }

  // 3) text button left of the chat bar (desktop) / checkmark (mobile)
  try {
    if (typeof uiApi.addComposerButton === "function") {
      composerBtn = uiApi.addComposerButton({ icon: UI_ICON, label: "Running Quests", tint: TINT_ON, onPress: () => toggleRun() });
      logMsg("Composer button added.");
    }
  } catch (err) { logMsg(`Composer button failed: ${err?.message ?? err}`); }

  // 4) Ctrl+Alt+Q starts/stops
  try {
    if (typeof uiApi.addShortcut === "function") {
      uiApi.addShortcut({ key: "q", ctrl: true, alt: true, run: () => toggleRun() });
      logMsg("Shortcut Ctrl+Alt+Q added.");
    }
  } catch (err) { logMsg(`Shortcut failed: ${err?.message ?? err}`); }
}

function destroyUI() {
  for (const fn of [headerBtn, composerBtn, serverBtn, panelHandle]) {
    try { if (typeof fn === "function") fn(); } catch (_) {}
  }
  headerBtn = composerBtn = serverBtn = panelHandle = null;
}

if (phoenix?.commands && typeof phoenix.commands.register === "function") {
  phoenix.commands.register({
    name: "quests-run",
    description: "1-click: auto-accept and complete all eligible Discord quests",
    execute() {
      void runQuestPass();
      return "1-click quest pass started.";
    }
  });
}

registerUi();
logMsg(`Quest Auto Complete v${UI_VERSION} loaded (platform: ${(typeof phoenix !== "undefined" && phoenix.platform) || "?"}).`);

if (typeof phoenix?.onUnload === "function") {
  phoenix.onUnload(() => {
    cancelled = true;
    for (const w of _waiters) w.resolve();
    _waiters.length = 0;
    destroyUI();
  });
}