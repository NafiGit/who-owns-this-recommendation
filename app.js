"use strict";

// All values below are invented for this toy demo. Units are map units, not miles.
const WEATHER = { x: 320, y: 205, r: 72 };
const FLIGHTS = [
  { id: "DEMO 101", route: [[50, 230], [550, 185]] },
  { id: "DEMO 202", route: [[80, 55], [540, 80]] },
  { id: "DEMO 303", route: [[100, 370], [520, 320]] },
];
const TARGET = FLIGHTS[0];
const START_AT = 0.16; // how far along its route each flight is when the run ends
// Candidate reroutes in the order the pretend model ranks them (shortest first).
const CANDIDATES = [
  [[350, 165]],
  [[200, 120], [330, 108], [440, 130]],
];
const VALID_SECONDS = 300;
const NS = "http://www.w3.org/2000/svg";

const state = { mode: "opaque", phase: "idle", progress: 0, rejected: false, secondsLeft: VALID_SECONDS };
let frame = 0;
let timer = 0;

const $ = (sel) => document.querySelector(sel);

// ---------- geometry ----------
function pointAlong([a, b], t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
function distanceToSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * dy);
}
function crossesWeather(path) {
  return path.slice(1).some((b, i) => distanceToSegment(WEATHER, path[i], b) < WEATHER.r);
}
function pathLength(path) {
  return path.slice(1).reduce((sum, b, i) => sum + Math.hypot(b[0] - path[i][0], b[1] - path[i][1]), 0);
}

// ---------- recommendation ----------
function recommend(mode) {
  const from = pointAlong(TARGET.route, START_AT);
  const to = TARGET.route[1];
  const paths = CANDIDATES.map((mid) => [from, ...mid, to]);
  const base = { flight: TARGET.id, from };

  // Opaque: takes the top-ranked path and tells the controller nothing else.
  if (mode === "opaque") return { ...base, path: paths[0] };

  // Accountable: a path must pass the weather check before it is shown.
  const index = paths.findIndex((p) => !crossesWeather(p));
  const path = paths[index];
  const current = [from, to];
  const extra = Math.round((pathLength(path) / pathLength(current) - 1) * 100);
  return {
    ...base,
    path,
    owner: "Traffic management supervisor (demo role)",
    reason: (crossesWeather(current)
      ? `${TARGET.id}'s current route crosses the weather advisory. `
      : "") + `This path adds ${extra}% to the remaining distance.`,
    weatherCheck: `Passed: path stays outside the advisory. ${index} higher-ranked path(s) failed and were discarded.`,
    cancel: "Sector controller (demo role) can reject; current route then stays",
  };
}

const STEPS = [
  { field: "owner", todo: "Find the owner", done: "Owner is named" },
  { field: "reason", todo: "Ask for the reason", done: "Reason is stated" },
  { field: "weatherCheck", todo: "Check the weather", done: "Weather check is attached" },
  { field: "cancel", todo: "Confirm who can cancel", done: "Reject path is shown" },
];

// ---------- map ----------
function el(name, attrs, text) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text) node.textContent = text;
  $("#map").appendChild(node);
  return node;
}
const points = (path) => path.map((p) => p.join(",")).join(" ");

function drawMap() {
  const svg = $("#map");
  svg.querySelectorAll(":scope > :not(desc)").forEach((n) => n.remove());
  for (let x = 50; x < 600; x += 50) el("line", { x1: x, y1: 0, x2: x, y2: 400, class: "grid" });
  for (let y = 50; y < 400; y += 50) el("line", { x1: 0, y1: y, x2: 600, y2: y, class: "grid" });

  el("circle", { cx: WEATHER.x, cy: WEATHER.y, r: WEATHER.r, class: "zone" });
  el("text", { x: WEATHER.x, y: WEATHER.y + 45, "text-anchor": "middle", class: "zone-label" }, "WX advisory");

  for (const f of FLIGHTS) el("polyline", { points: points(f.route), class: "route" });

  if (state.phase === "done" && !state.rejected) {
    const rec = recommend(state.mode);
    const bad = crossesWeather(rec.path);
    el("polyline", { points: points(rec.path), class: bad ? "suggest bad" : "suggest" });
    if (bad) {
      // Mark the point on the path's first leg that is closest to the weather centre.
      const [a, b] = rec.path;
      let best = a;
      for (let t = 0; t <= 1; t += 0.02) {
        const p = pointAlong([a, b], t);
        if (Math.hypot(p[0] - WEATHER.x, p[1] - WEATHER.y) < Math.hypot(best[0] - WEATHER.x, best[1] - WEATHER.y)) best = p;
      }
      el("circle", { cx: best[0], cy: best[1], r: 10, class: "cross" });
    }
  }

  for (const f of FLIGHTS) {
    const [x, y] = pointAlong(f.route, state.progress);
    const [a, b] = f.route;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    el("path", { d: "M11 0 L-8 7 L-4 0 L-8 -7 Z", class: "plane", transform: `translate(${x} ${y}) rotate(${angle})` });
    el("text", { x: x - 12, y: y - 14 }, f.id);
  }
}

// ---------- panels ----------
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function renderCard() {
  const card = $("#card");
  if (state.phase !== "done") {
    card.innerHTML = `<h2>Suggestion</h2><p class="muted">${state.phase === "running" ? "Scenario running…" : "Press “Run scenario” to get a suggestion."}</p>`;
    return;
  }
  const rec = recommend(state.mode);
  if (state.mode === "opaque") {
    card.innerHTML = `<h2>Suggestion</h2><p class="headline">Reroute suggested</p>`;
    return;
  }
  const expired = state.secondsLeft <= 0;
  const status = state.rejected ? "Rejected. Current route stays." : expired ? "Expired. Run the scenario again." : "";
  card.innerHTML = `
    <h2>Suggestion</h2>
    <p class="headline">Reroute suggested: ${rec.flight}</p>
    <dl>
      <dt>Owner</dt><dd>${rec.owner}</dd>
      <dt>Reason</dt><dd>${rec.reason}</dd>
      <dt>Weather</dt><dd>${rec.weatherCheck}</dd>
      <dt>Expires in</dt><dd id="expiry">${clock(state.secondsLeft)}</dd>
      <dt>Cancel</dt><dd>${rec.cancel}</dd>
    </dl>
    <button type="button" id="reject" ${state.rejected || expired ? "disabled" : ""}>Reject suggestion</button>
    <p class="muted" id="card-status">${status}</p>`;
  $("#reject").addEventListener("click", () => {
    state.rejected = true;
    clearInterval(timer);
    render();
  });
}

function renderChecklist() {
  const list = $("#checklist");
  const flag = $("#flag");
  if (state.phase !== "done") {
    list.innerHTML = "";
    $("#step-count").textContent = "–";
    flag.hidden = true;
    return;
  }
  const rec = recommend(state.mode);
  list.innerHTML = STEPS.map((s) =>
    rec[s.field] ? `<li class="done">${s.done}</li>` : `<li class="todo">${s.todo}</li>`).join("");
  $("#step-count").textContent = STEPS.filter((s) => !rec[s.field]).length;

  const bad = crossesWeather(rec.path);
  flag.hidden = false;
  flag.className = bad ? "flag" : "flag ok";
  flag.textContent = bad
    ? "Warning: the suggested path crosses the weather advisory zone."
    : "The suggested path stays outside the weather advisory zone.";
}

function renderStatus() {
  const crossing = FLIGHTS.filter((f) => crossesWeather(f.route)).length;
  $("#map-status").textContent = `${FLIGHTS.length} demo flights · ${crossing} current route(s) cross the advisory zone` +
    (state.rejected && state.mode === "accountable" ? " · suggestion rejected" : "");
}

function render() {
  drawMap();
  renderCard();
  renderChecklist();
  renderStatus();
}

// ---------- actions ----------
function startExpiry() {
  const deadline = Date.now() + VALID_SECONDS * 1000;
  timer = setInterval(() => {
    state.secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (state.secondsLeft === 0) {
      clearInterval(timer);
      render();
    } else if ($("#expiry")) {
      // Update only the number so the Reject button keeps keyboard focus.
      $("#expiry").textContent = clock(state.secondsLeft);
    }
  }, 1000);
}

function run() {
  cancelAnimationFrame(frame);
  clearInterval(timer);
  Object.assign(state, { phase: "running", progress: 0, rejected: false, secondsLeft: VALID_SECONDS });
  render();
  const start = performance.now();
  const step = (now) => {
    const t = Math.max(0, Math.min(1, (now - start) / 1500));
    state.progress = START_AT * t;
    if (t < 1) {
      drawMap();
      frame = requestAnimationFrame(step);
    } else {
      state.phase = "done";
      startExpiry();
      render();
    }
  };
  frame = requestAnimationFrame(step);
}

// Switching mode keeps the same run; a rejection stays recorded until the next run.
function setMode(mode) {
  state.mode = mode;
  if (mode === "opaque") state.rejectedInAccountable = state.rejected;
  document.querySelectorAll("[data-mode]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
  render();
}

document.querySelectorAll("[data-mode]").forEach((b) =>
  b.addEventListener("click", () => setMode(b.dataset.mode)));
$("#run").addEventListener("click", run);
render();
