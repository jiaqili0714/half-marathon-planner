"use strict";
const KM = 1.609344;
const STORAGE_KEY = "half-ready-v1";
const START = "2026-12-28";
const RACE = "2027-04-25";
const BLUEPRINT = [
  [3, 3, 5],
  [3, 3.5, 6],
  [3.5, 4, 6.5],
  [3, 3, 5],
  [4, 4, 7],
  [4, 4, 7.5],
  [4, 4.5, 8],
  [3.5, 4, 6],
  [4.5, 4.5, 8.5],
  [4.5, 5, 9],
  [5, 5, 10],
  [4, 4, 7.5],
  [5, 5, 10.5],
  [3, 3, 10],
  [2, 3, 4],
  [3, 4, 6],
  [3, 2, 13.1],
];
const DAYS = ["Tue", "Thu", "Sun"];
const OFFSETS = [1, 3, 6];
const $ = (id) => document.getElementById(id);
const round = (n, d = 1) => Number(n.toFixed(d));
const sum = (items) => items.reduce((a, b) => a + b, 0);
const text = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const dateObj = (day) => new Date(`${day}T12:00:00Z`);
const addDays = (day, n) => {
  const d = dateObj(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const difference = (a, b) => Math.round((dateObj(a) - dateObj(b)) / 86400000);
const fmtDate = (day) =>
  dateObj(day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const localToday = () => {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((t) => p.find((x) => x.type === t).value)
    .join("-");
};
const validDate = (s) =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(dateObj(s).getTime()) &&
  dateObj(s).toISOString().slice(0, 10) === s;
const inRange = (x, min, max) =>
  typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;
const currentIndex = () =>
  Math.min(16, Math.max(0, Math.floor(difference(localToday(), START) / 7)));
const weekStart = (i) => addDays(START, 7 * i);
const weekEnd = (i) => addDays(weekStart(i), 6);
const raceLabel = (i) =>
  i === 13 ? "Cherry Blossom" : i === 16 ? "Alexandria Half" : null;
const weekType = (i, j) =>
  j === 2 ? raceLabel(i) || "Long run" : i === 14 ? "Recovery run" : "Easy run";
const freshState = () => ({
  schemaVersion: 1,
  unit: "mi",
  speed: 4.8,
  runs: [],
  weeklyHealth: [],
  overrides: {},
  baseline: null,
  lastSync: null,
});
function readLocalState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved?.schemaVersion === 1 ? { ...freshState(), ...saved } : null;
  } catch {
    return null;
  }
}
let state = readLocalState() || freshState();
let selected = currentIndex();
let editingId = null;
let toastTimer;
function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("visible"), 3400);
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    toast("Browser storage unavailable. Export a backup before closing.");
    return false;
  }
}
function distances(i) {
  return state.overrides[weekStart(i)]?.distances || BLUEPRINT[i];
}
function weekRuns(i) {
  return state.runs.filter(
    (r) => r.date >= weekStart(i) && r.date <= weekEnd(i),
  );
}
function reviewFor(i) {
  return state.weeklyHealth.find((r) => r.weekStart === weekStart(i)) || null;
}
function total(i) {
  return sum(distances(i));
}
function actual(i) {
  return sum(weekRuns(i).map((r) => r.miles));
}
function hasActual(i) {
  return weekRuns(i).length > 0 || reviewFor(i)?.workoutsComplete === true;
}
function pace(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const t = Math.round(seconds);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
function duration(minutes) {
  const sec = Math.round(minutes * 60);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}
function disp(miles, unit = state.unit) {
  return `${round(unit === "km" ? miles * KM : miles)} ${unit}`;
}
function dual(miles, inline = false) {
  const secondary = state.unit === "mi" ? "km" : "mi";
  return inline
    ? `<span class="inline-dual">${disp(miles)} <span>/ ${disp(miles, secondary)}</span></span>`
    : `<span class="dual">${disp(miles)}</span><span class="dual-sub">${disp(miles, secondary)}</span>`;
}
function speedText(i, j) {
  if (j === 2 && raceLabel(i)) return "Race day";
  if (i === 14) return "4.0–4.3 mph";
  return j === 2 ? "4.2–4.6 mph" : "4.3–4.6 mph";
}
function formatWeek(i) {
  return `Week ${i + 1} (${fmtDate(weekStart(i))}–${fmtDate(weekEnd(i))})`;
}
function selectWeek(i) {
  selected = Math.min(16, Math.max(0, i));
  render();
  const row = $("calendar-rows").querySelector(`[data-week="${selected}"]`);
  row?.scrollIntoView({
    block: "nearest",
    behavior: "smooth",
    inline: "nearest",
    container: "nearest",
  });
}
function renderHero() {
  const days = Math.max(0, difference(RACE, localToday()));
  $("countdown-number").textContent = days ? round(days / 7, 1) : "0";
  $("countdown-label").textContent = days
    ? "weeks to go"
    : localToday() === RACE
      ? "race day"
      : "race complete";
  const percent = Math.max(
    0,
    Math.min(
      100,
      (difference(localToday(), START) / difference(RACE, START)) * 100,
    ),
  );
  $("timeline-progress").style.width = `${percent}%`;
  $("unit-mi").setAttribute("aria-pressed", state.unit === "mi");
  $("unit-km").setAttribute("aria-pressed", state.unit === "km");
}
function renderWeek() {
  $("week-select").value = String(selected);
  $("previous-week").disabled = selected === 0;
  $("next-week").disabled = selected === 16;
  $("week-heading").textContent =
    selected === currentIndex() ? "This week" : `Week ${selected + 1}`;
  $("workout-rows").innerHTML = distances(selected)
    .map((m, i) => {
      const day = addDays(weekStart(selected), OFFSETS[i]);
      const records = state.runs.filter((r) => r.date === day);
      const done = records.length > 0;
      const logged = sum(records.map((r) => r.miles));
      const rest = m === 0;
      const activity = rest ? "Rest / reassess" : weekType(selected, i);
      const speed = rest ? "—" : speedText(selected, i);
      const status =
        rest && !done
          ? '<span class="dual-sub">Rest</span>'
          : `<button class="status-button ${done ? "complete" : ""}" data-session="${i}" aria-label="${done ? "View logged run" : "Log run"} ${day}">${done ? `✓ ${disp(logged)}` : "+ Log"}</button>`;
      return `<tr><td><span class="day-tag">${DAYS[i]}</span><span class="dual-sub">${fmtDate(day)}</span></td><td>${activity}</td><td>${dual(m, true)}</td><td>${speed}</td><td>${status}</td></tr>`;
    })
    .join("");
  const override = state.overrides[weekStart(selected)];
  $("week-note").textContent = override
    ? `${override.mode === "automatic" ? "Auto-adjusted" : "Adjusted"} after week ${override.fromWeek}: ${override.reason}`
    : raceLabel(selected)
      ? `${raceLabel(selected)} is on Sunday. Keep the preceding sessions easy.`
      : selected === 14
        ? "Recovery week after Cherry Blossom. Rest if soreness or fatigue persists."
        : [3, 7, 11].includes(selected)
          ? "Cutback week — lower mileage for adaptation and recovery."
          : "Easy effort for all three runs. Walk breaks are welcome.";
}
function renderCalendar() {
  $("calendar-rows").innerHTML = BLUEPRINT.map((_, i) => {
    const d = distances(i),
      logged = hasActual(i),
      race = raceLabel(i),
      adjusted = state.overrides[weekStart(i)];
    return `<tr data-week="${i}" tabindex="0" role="button" aria-label="${formatWeek(i)}" ${selected === i ? 'class="selected"' : ""}><td><b>W${i + 1}</b><span class="dual-sub">${fmtDate(weekStart(i))}–${fmtDate(weekEnd(i))}</span>${adjusted ? `<span class="adjusted">${adjusted.mode === "automatic" ? "Auto-adjusted" : "Adjusted"}</span>` : ""}</td>${d.map((m, j) => `<td>${j === 2 && race ? `<span class="race">${race}</span>` : ""}${dual(m)}</td>`).join("")}<td>${dual(total(i))}</td><td class="actual-cell ${logged ? "logged" : ""}">${logged ? dual(actual(i)) : '<span class="dual-sub">—</span>'}</td></tr>`;
  }).join("");
}
function renderProgress() {
  const p = total(selected),
    a = actual(selected),
    known = hasActual(selected),
    sec = state.unit === "mi" ? "km" : "mi",
    pct = p > 0 ? Math.round((a / p) * 100) : 0;
  $("planned-total").textContent = disp(p);
  $("planned-secondary").textContent = `/ ${disp(p, sec)}`;
  $("actual-total").textContent = known ? disp(a) : "—";
  $("actual-secondary").textContent = known
    ? `/ ${disp(a, sec)}`
    : "No runs logged";
  $("completion-value").textContent = known ? `${pct}%` : "—";
  $("completion-bar").setAttribute(
    "aria-valuenow",
    known ? Math.min(100, pct) : 0,
  );
  $("completion-bar").querySelector("div").style.width =
    `${known ? Math.min(100, pct) : 0}%`;
  const maxValue =
      Math.max(...BLUEPRINT.map((_, i) => Math.max(total(i), actual(i)))) *
      (state.unit === "km" ? KM : 1),
    axisMax = Math.max(4, Math.ceil(maxValue / 4) * 4),
    toPrimary = (m) => m * (state.unit === "km" ? KM : 1);
  $("chart").innerHTML =
    `<div class="chart-axis">${[4, 3, 2, 1, 0].map((v) => `<span>${round((axisMax * v) / 4, 0)} ${v === 4 ? state.unit : ""}</span>`).join("")}</div><div class="chart-bars">${BLUEPRINT.map((_, i) => `<button class="bar-group ${i === selected ? "active" : ""}" data-chart-week="${i}" aria-label="Week ${i + 1}, planned ${disp(total(i))}, actual ${hasActual(i) ? disp(actual(i)) : "no data"}" title="W${i + 1} · Plan ${disp(total(i))} · Actual ${hasActual(i) ? disp(actual(i)) : "—"}"><span class="bar-pair"><span class="bar plan" style="height:${(toPrimary(total(i)) / axisMax) * 100}%"></span>${hasActual(i) ? `<span class="bar actual-bar" style="height:${(toPrimary(actual(i)) / axisMax) * 100}%"></span>` : '<span class="bar"></span>'}</span><span class="bar-label">${i + 1}</span></button>`).join("")}</div>`;
}
function olderMetric(i, k) {
  const previous = state.weeklyHealth
    .filter((r) => r.weekStart < weekStart(i) && inRange(r[k], 0, 1000))
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
  return previous?.[k] ?? state.baseline?.[k] ?? null;
}
function computeAdjustment(i, review, automatic = false) {
  if (i === 16)
    return {
      title: "Race week complete",
      reason:
        "After the half, prioritize recovery and review your race. No further plan is scheduled.",
      distances: null,
    };
  const next = i + 1,
    base = BLUEPRINT[next],
    runs = weekRuns(i),
    a = actual(i),
    p = total(i),
    longest = Math.max(0, ...runs.map((r) => r.miles));
  if (review.symptoms === "pain" || runs.some((r) => r.pain))
    return {
      title: "Pause and assess symptoms",
      reason:
        "Do not increase training while pain or unusual symptoms persist. Seek appropriate medical advice when needed. Reassess race participation if applicable.",
      distances: automatic ? [0, 0, raceLabel(next) ? base[2] : 0] : null,
    };
  if (localToday() <= weekEnd(i) || !review.workoutsComplete)
    return {
      title: "Complete the week first",
      reason:
        "Confirm the full week of activity before changing future mileage. Continue easy running as tolerated.",
      distances: null,
    };
  if (
    !automatic &&
    (review.symptoms !== "none" || review.fatigue === "unknown")
  )
    return {
      title: "Check how you feel",
      reason:
        "Record fatigue and any symptoms before changing the next-week plan.",
      distances: null,
    };
  if (!runs.length)
    return {
      title: "Review your return to running",
      reason:
        "No runs were logged this week. Reassess the starting load before resuming a higher schedule.",
      distances: automatic ? [0, 0, raceLabel(next) ? base[2] : 0] : null,
    };
  const priorRhr = olderMetric(i, "rhr");
  const priorHrv = olderMetric(i, "hrv");
  const highRhr =
    review.rhr != null && priorRhr != null && review.rhr >= priorRhr + 5;
  const lowHrv =
    review.hrv != null && priorHrv > 0 && review.hrv < priorHrv * 0.8;
  const lowSleep = review.sleep != null && review.sleep < 6;
  const recoveryFlags = [highRhr, lowHrv, lowSleep].filter(Boolean).length;
  const tired = review.fatigue === "high" || recoveryFlags >= 2;
  const comparableRecovery = [
    review.rhr != null && priorRhr != null,
    review.hrv != null && priorHrv > 0,
    review.sleep != null,
  ].filter(Boolean).length;
  // An automatic review cannot infer how someone feels from wearable data.
  // Missing recovery data or one adverse trend caps the next week at completed mileage.
  const cautious = automatic && (comparableRecovery < 2 || recoveryFlags > 0);
  const limited = tired || a < p * 0.8 || cautious;
  if (raceLabel(next)) {
    const needsReview = limited || (automatic && review.symptoms !== "none");
    return {
      title: "Race readiness check",
      reason: needsReview
        ? "Keep pre-race sessions short and easy. Reassess race readiness if recovery or symptoms are uncertain."
        : "Keep the short pre-race runs easy. Plan race effort based on how you recover.",
      distances: automatic
        ? [
            needsReview ? Math.min(base[0], 2) : base[0],
            needsReview ? Math.min(base[1], 2) : base[1],
            base[2],
          ]
        : null,
    };
  }
  const cap = limited
    ? Math.min(sum(base), a * (tired ? 0.85 : 1.0))
    : Math.min(sum(base), a * 1.1);
  const floorQuarter = (x) => Math.floor((x + 1e-8) * 4) / 4;
  const target = floorQuarter(cap);
  if (target < 3)
    return {
      title: "Rebuild gradually",
      reason:
        "Current recorded volume is too low to infer a safe three-run plan. Choose short comfortable sessions and reassess.",
      distances: automatic ? [0, 0, 0] : null,
    };
  const long = floorQuarter(
    Math.min(base[2], longest + (limited ? 0 : 1), target * 0.52),
  );
  const easyTotal = target - long;
  const first = floorQuarter(Math.min(base[0], easyTotal / 2));
  const second = floorQuarter(Math.min(base[1], easyTotal - first));
  const adjusted = [first, second, long];
  if (adjusted.some((x) => x <= 0))
    return {
      title: "Rebuild gradually",
      reason:
        "Start with smaller comfortable sessions and reassess before increasing mileage.",
      distances: automatic ? [0, 0, 0] : null,
    };
  const same = adjusted.every((x, j) => x === base[j]);
  const reason = tired
    ? "Recovery indicators or reported fatigue suggest a lighter week."
    : a < p * 0.8
      ? "Recorded miles were below the weekly target. Build from the completed volume."
      : cautious
        ? "Recovery data is limited or shows a change. Keep mileage at or below the recorded week."
        : automatic && review.symptoms !== "none"
          ? "Gradual progression based on recorded mileage and recovery trends. Check how you feel before each run."
          : same
            ? "Completed mileage and reported recovery support the scheduled next week."
            : "Build gradually from your completed mileage and longest run.";
  return {
    title: same
      ? "Keep the next week"
      : limited
        ? "Reduce next week"
        : "Adapt next week",
    reason,
    distances: adjusted,
  };
}
function renderRecovery() {
  const review = reviewFor(selected);
  const fallback =
    state.weeklyHealth
      .filter((r) => r.weekStart <= weekStart(selected))
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0] ||
    state.baseline;
  const data = review || fallback;
  for (const [id, key] of [
    ["rhr", "rhr"],
    ["hrv", "hrv"],
    ["sleep", "sleep"],
    ["vo2", "vo2"],
  ])
    $(id).textContent = data?.[key] != null ? round(data[key]) : "—";
  $("health-status").textContent = review
    ? `Week ${selected + 1} · ${review.workoutsComplete ? "Workout log confirmed" : "Workout coverage unconfirmed"}${review.asOf ? ` · ${fmtDate(review.asOf)}` : ""}`
    : fallback
      ? `Latest available: ${fallback.period || fmtDate(fallback.weekStart)} · not this week's measurements`
      : "No Health data imported";
  const rec = review
    ? computeAdjustment(selected, review, review.automatic === true)
    : null;
  const sync = state.lastSync;
  $("sync-status").textContent = sync
    ? `Last Health sync: ${fmtDate(sync.asOf)} · ${sync.message}`
    : "Weekly Health sync · Mondays, 9 AM ET";
  $("sync-status").dataset.state = sync?.status || "waiting";
  $("recommendation").innerHTML = rec
    ? `<b>${text(rec.title)}</b><p>${text(rec.reason)}</p>`
    : "<b>Recommendation</b><p>Weekly Health sync reviews the previous week and adapts the next plan when coverage is complete.</p>";
}
function renderSpeed() {
  const s = state.speed;
  $("speed-value").textContent = s.toFixed(1);
  $("speed-pace").textContent =
    `${pace(3600 / s)}/mi · ${pace(3600 / (s * KM))}/km · ${round(s * KM)} km/h`;
  $("treadmill-slider").value = String(s);
  document.querySelectorAll("[data-speed]").forEach((b) => {
    const chosen = Number(b.dataset.speed) === s;
    b.classList.toggle("active", chosen);
    b.setAttribute("aria-pressed", chosen);
  });
}
function renderRuns() {
  const filter = $("log-filter").value;
  const rows = (filter === "week" ? weekRuns(selected) : state.runs)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
  $("run-summary").textContent = rows.length
    ? `${rows.length} run${rows.length === 1 ? "" : "s"} · ${disp(sum(rows.map((r) => r.miles)))} / ${disp(sum(rows.map((r) => r.miles)), state.unit === "mi" ? "km" : "mi")}`
    : "Import Health data or log a run to start tracking.";
  $("run-rows").innerHTML = rows.length
    ? rows
        .map(
          (r) =>
            `<tr><td>${fmtDate(r.date)} <span class="dual-sub">${r.date.slice(0, 4)}</span></td><td>${text(r.type || "Run")}${r.source === "health" ? '<span class="dual-sub">Health</span>' : ""}${r.pain ? '<span class="dual-sub">Symptoms recorded</span>' : ""}</td><td>${dual(r.miles)}</td><td>${duration(r.minutes)}</td><td>${pace((r.minutes * 60) / r.miles)}/mi<span class="dual-sub">${pace((r.minutes * 60) / (r.miles * KM))}/km</span></td><td>${r.effort != null ? `${r.effort}/10` : "—"}</td><td><div class="run-actions"><button class="inline-action" data-edit="${text(r.id)}">Edit</button><button class="inline-action delete" data-delete="${text(r.id)}">Delete</button></div></td></tr>`,
        )
        .join("")
    : '<tr><td colspan="7" class="empty-row">No runs recorded for this view.</td></tr>';
}
function render() {
  renderHero();
  renderWeek();
  renderCalendar();
  renderProgress();
  renderRecovery();
  renderSpeed();
  renderRuns();
}
function openRun(session = null, existing = null) {
  editingId = existing?.id ?? null;
  $("run-form").reset();
  $("run-form-error").textContent = "";
  $("run-dialog-title").textContent = existing ? "Edit run" : "Log a run";
  $("run-date").value =
    existing?.date ??
    (session !== null
      ? addDays(weekStart(selected), OFFSETS[session])
      : localToday());
  $("run-type").value =
    existing?.type ||
    (session !== null
      ? session === 2 && raceLabel(selected)
        ? "Race"
        : weekType(selected, session)
      : "Easy run");
  $("run-unit").value = state.unit;
  const miles =
    existing?.miles ?? (session !== null ? distances(selected)[session] : null);
  $("run-distance").value =
    miles != null ? round(state.unit === "km" ? miles * KM : miles, 2) : "";
  $("run-duration").value = existing ? round(existing.minutes, 2) : "";
  $("run-effort").value = existing?.effort ?? "";
  $("run-pain").checked = existing?.pain ?? false;
  $("run-notes").value = existing?.notes ?? "";
  $("run-dialog").showModal();
}
function numOrNull(id) {
  const v = $(id).value;
  return v === "" ? null : Number(v);
}
function saveRun(event) {
  event.preventDefault();
  const date = $("run-date").value;
  const distance = Number($("run-distance").value),
    miles = distance / ($("run-unit").value === "km" ? KM : 1),
    minutes = Number($("run-duration").value),
    effort = numOrNull("run-effort");
  if (
    !validDate(date) ||
    !inRange(miles, 0.001, 100) ||
    !inRange(minutes, 0.1, 1440)
  ) {
    $("run-form-error").textContent =
      "Enter a valid date, distance and duration.";
    return;
  }
  const previous = state.runs.find((r) => r.id === editingId);
  const run = {
    id: editingId || crypto.randomUUID(),
    date,
    miles: round(miles, 5),
    minutes: round(minutes, 4),
    type: $("run-type").value,
    source: previous?.source || "manual",
    effort,
    pain: $("run-pain").checked,
    notes: $("run-notes").value.trim(),
  };
  if (editingId)
    state.runs = state.runs.map((r) => (r.id === editingId ? run : r));
  else state.runs.push(run);
  save();
  $("run-dialog").close();
  render();
  toast(editingId ? "Run updated" : "Run saved");
}
function cleanHealth(raw) {
  if (!raw || typeof raw !== "object") throw Error("Invalid Health record.");
  const record = {};
  if (raw.weekStart !== undefined) {
    if (!validDate(raw.weekStart) || difference(raw.weekStart, START) % 7 !== 0)
      throw Error("weeklyHealth.weekStart must be a Monday (YYYY-MM-DD).");
    record.weekStart = raw.weekStart;
  }
  for (const [key, min, max] of [
    ["rhr", 25, 150],
    ["hrv", 1, 300],
    ["sleep", 0, 24],
    ["vo2", 5, 100],
  ])
    if (raw[key] != null) {
      if (!inRange(raw[key], min, max)) throw Error(`Invalid ${key} value.`);
      record[key] = round(raw[key], 2);
    } else if (Object.hasOwn(raw, key)) record[key] = null;
  if (validDate(raw.asOf)) record.asOf = raw.asOf;
  if (typeof raw.period === "string") record.period = raw.period.slice(0, 90);
  if (typeof raw.notes === "string") record.notes = raw.notes.slice(0, 500);
  if (typeof raw.workoutsComplete === "boolean")
    record.workoutsComplete = raw.workoutsComplete;
  if (["unknown", "normal", "high"].includes(raw.fatigue))
    record.fatigue = raw.fatigue;
  if (["unknown", "none", "pain"].includes(raw.symptoms))
    record.symptoms = raw.symptoms;
  if (raw.automatic === true) record.automatic = true;
  return record;
}
function cleanRun(r) {
  if (
    !r ||
    typeof r !== "object" ||
    !validDate(r.date) ||
    !inRange(r.miles, 0.001, 100) ||
    !inRange(r.minutes, 0.1, 1440)
  )
    throw Error("Every run needs date, miles and minutes with valid values.");
  return {
    id:
      typeof r.id === "string" && r.id.length <= 200
        ? r.id
        : crypto.randomUUID(),
    date: r.date,
    miles: round(r.miles, 5),
    minutes: round(r.minutes, 4),
    type: ["Easy run", "Long run", "Recovery run", "Race", "Run"].includes(
      r.type,
    )
      ? r.type
      : "Run",
    source: r.source === "manual" ? "manual" : "health",
    effort: inRange(r.effort, 1, 10) ? r.effort : null,
    pain: r.pain === true,
    notes: typeof r.notes === "string" ? r.notes.slice(0, 500) : "",
  };
}
function parseImport(value) {
  const data = JSON.parse(value);
  if (!data || data.schemaVersion !== 1 || typeof data !== "object")
    throw Error("Expected a Half Ready JSON file with schemaVersion: 1.");
  if (
    !Array.isArray(data.runs) &&
    !Array.isArray(data.weeklyHealth) &&
    !data.baseline
  )
    throw Error("No runs, weeklyHealth, or baseline provided.");
  const runs = (data.runs || []).map(cleanRun);
  const weekly = (data.weeklyHealth || []).map((r) => {
    const c = cleanHealth(r);
    if (!c.weekStart) throw Error("Each weeklyHealth record needs weekStart.");
    return c;
  });
  const baseline = data.baseline ? cleanHealth(data.baseline) : null;
  const overrides = {};
  for (const [key, val] of Object.entries(data.overrides || {})) {
    const ix = difference(key, START) / 7;
    if (
      !Number.isInteger(ix) ||
      ix < 0 ||
      ix > 16 ||
      !Array.isArray(val?.distances) ||
      val.distances.length !== 3 ||
      !val.distances.every((x) => inRange(x, 0, 30))
    )
      continue;
    if (raceLabel(ix) && val.distances[2] !== BLUEPRINT[ix][2]) continue;
    overrides[key] = {
      distances: val.distances.map((x) => round(x, 2)),
      reason: String(val.reason || "Restored adjustment").slice(0, 250),
      fromWeek: inRange(val.fromWeek, 1, 17) ? val.fromWeek : ix,
      mode: val.mode === "automatic" ? "automatic" : "manual",
    };
  }
  let healthSync = null;
  if (data.healthSync !== undefined) {
    const sync = data.healthSync;
    if (
      !sync ||
      !validDate(sync.asOf) ||
      sync.asOf > localToday() ||
      !["baseline", "weekly"].includes(sync.kind)
    ) {
      throw Error("Health sync metadata is invalid or dated in the future.");
    }
    if (
      sync.kind === "weekly" &&
      (!validDate(sync.weekStart) ||
        !weekly.some((record) => record.weekStart === sync.weekStart))
    ) {
      throw Error("Weekly Health sync needs the matching weeklyHealth record.");
    }
    healthSync = {
      kind: sync.kind,
      asOf: sync.asOf,
      weekStart: sync.kind === "weekly" ? sync.weekStart : null,
    };
  }
  const savedSync = data.lastSync;
  const lastSync =
    savedSync &&
    validDate(savedSync.asOf) &&
    savedSync.asOf <= localToday() &&
    ["synced", "partial"].includes(savedSync.status) &&
    typeof savedSync.message === "string"
      ? {
          asOf: savedSync.asOf,
          status: savedSync.status,
          message: savedSync.message.slice(0, 250),
          kind: savedSync.kind,
          weekStart: validDate(savedSync.weekStart)
            ? savedSync.weekStart
            : null,
          updatedWeek: inRange(savedSync.updatedWeek, 1, 17)
            ? savedSync.updatedWeek
            : null,
        }
      : null;
  return {
    runs,
    weekly,
    baseline,
    overrides,
    healthSync,
    lastSync,
    unit: ["mi", "km"].includes(data.unit) ? data.unit : null,
    speed: inRange(data.speed, 3, 7) ? round(data.speed) : null,
  };
}
function mergeImport(data) {
  let added = 0;
  const staleSync =
    data.healthSync && state.lastSync?.asOf > data.healthSync.asOf;
  for (const r of data.runs) {
    const existing = state.runs.find(
      (x) =>
        x.id === r.id ||
        (x.date === r.date &&
          Math.abs(x.miles - r.miles) < 0.02 &&
          Math.abs(x.minutes - r.minutes) < 0.3),
    );
    if (existing) {
      if (!staleSync && existing.source !== "manual" && r.source === "health") {
        existing.miles = r.miles;
        existing.minutes = r.minutes;
      }
      continue;
    }
    state.runs.push(r);
    added++;
  }
  for (const record of data.weekly) {
    const i = state.weeklyHealth.findIndex(
      (r) => r.weekStart === record.weekStart,
    );
    if (i === -1) state.weeklyHealth.push(record);
    else {
      const old = state.weeklyHealth[i];
      if (data.healthSync && old.asOf && record.asOf && old.asOf > record.asOf)
        continue;
      const incoming = Object.fromEntries(
        Object.entries(record).filter(([, v]) => v !== null),
      );
      // A later, incomplete source refresh cannot negate a verified workout log.
      if (
        data.healthSync &&
        old.workoutsComplete &&
        incoming.workoutsComplete === false
      ) {
        delete incoming.workoutsComplete;
      }
      state.weeklyHealth[i] = {
        ...old,
        ...incoming,
        fatigue: old.fatigue ?? incoming.fatigue,
        symptoms: old.symptoms ?? incoming.symptoms,
        notes: old.notes || incoming.notes,
      };
    }
  }
  if (
    data.baseline &&
    !staleSync &&
    (!state.baseline?.asOf ||
      !data.baseline.asOf ||
      data.baseline.asOf >= state.baseline.asOf)
  ) {
    state.baseline = { ...state.baseline, ...data.baseline };
  }
  state.overrides = { ...state.overrides, ...data.overrides };
  if (
    data.lastSync &&
    (!state.lastSync || data.lastSync.asOf > state.lastSync.asOf)
  )
    state.lastSync = data.lastSync;
  if (data.unit) state.unit = data.unit;
  if (data.speed) state.speed = data.speed;
  return added;
}
function applyHealthSync(sync) {
  if (!sync || (state.lastSync?.asOf && sync.asOf < state.lastSync.asOf))
    return null;
  const finish = (status, message, updatedWeek = null) => {
    state.lastSync = { ...sync, status, message, updatedWeek };
    return state.lastSync;
  };
  if (sync.kind === "baseline") return finish("synced", "Baseline refreshed");
  const i = difference(sync.weekStart, START) / 7;
  const review = state.weeklyHealth.find(
    (record) => record.weekStart === sync.weekStart,
  );
  if (
    !review ||
    !review.workoutsComplete ||
    localToday() <= addDays(sync.weekStart, 6)
  ) {
    return finish("partial", "Incomplete workout coverage · plan held");
  }
  if (i < 0)
    return finish("synced", "Preparation week synced · initial plan retained");
  if (i >= BLUEPRINT.length - 1)
    return finish("synced", "Final race week synced · recovery next");
  const next = i + 1;
  if (next !== currentIndex() || localToday() > RACE) {
    return finish("synced", "Past workouts synced · historical plans retained");
  }
  const existing = state.overrides[weekStart(next)];
  if (existing && existing.mode !== "automatic") {
    return finish("synced", `Week ${next + 1} manual plan retained`);
  }
  if (weekRuns(next).length) {
    return finish("synced", `Week ${next + 1} already started · plan retained`);
  }
  review.automatic = true;
  const adjustment = computeAdjustment(i, review, true);
  if (!adjustment.distances) return finish("partial", adjustment.title);
  state.overrides[weekStart(next)] = {
    distances: adjustment.distances,
    reason: adjustment.reason,
    fromWeek: i + 1,
    mode: "automatic",
  };
  return finish(
    "synced",
    `Week ${next + 1} reviewed · ${disp(sum(adjustment.distances))} planned`,
    next + 1,
  );
}
async function handleImport(event) {
  event.preventDefault();
  $("import-error").textContent = "";
  try {
    const file = $("import-file").files[0];
    if (file && file.size > 2_000_000)
      throw Error("Choose a JSON file smaller than 2 MB.");
    const source =
      $("import-text").value.trim() || (file ? await file.text() : "");
    if (!source) throw Error("Select a JSON file or paste its content.");
    const data = parseImport(source);
    // The scheduler may be using another tab of the same browser profile.
    state = readLocalState() || state;
    const added = mergeImport(data);
    const sync = applyHealthSync(data.healthSync);
    const persisted = save();
    $("import-dialog").close();
    render();
    if (persisted) {
      toast(
        sync
          ? `Health sync ${sync.status === "partial" ? "partial" : "complete"} · ${sync.message}`
          : `Import complete · ${added} new run${added === 1 ? "" : "s"}`,
      );
    }
  } catch (e) {
    $("import-error").textContent = e.message || "Could not read the file.";
  }
}
function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `half-ready-backup-${localToday()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Backup exported");
}
function currentReviewInput() {
  return {
    weekStart: weekStart(selected),
    rhr: numOrNull("review-rhr"),
    hrv: numOrNull("review-hrv"),
    sleep: numOrNull("review-sleep"),
    vo2: numOrNull("review-vo2"),
    fatigue: $("review-fatigue").value,
    symptoms: $("review-symptoms").value,
    workoutsComplete: $("review-complete").checked,
    asOf: localToday(),
    notes: $("review-notes").value.trim(),
  };
}
function updatePreview() {
  const r = currentReviewInput();
  const decision = computeAdjustment(selected, r);
  $("review-preview").textContent =
    `${decision.title}\n${decision.reason}${decision.distances ? `\nWeek ${selected + 2}: ${decision.distances.map((m) => disp(m)).join(" · ")} (${disp(sum(decision.distances))} total)` : ""}`;
  $("apply-adjustment").disabled = !decision.distances;
}
function openReview() {
  const review = reviewFor(selected);
  $("review-form").reset();
  $("review-title").textContent = `week ${selected + 1}`;
  $("review-stats").textContent =
    `${formatWeek(selected)} · ${hasActual(selected) ? disp(actual(selected)) : "No recorded mileage"} / ${disp(total(selected))} planned`;
  for (const key of ["rhr", "hrv", "sleep", "vo2"])
    $(`review-${key}`).value = review?.[key] ?? "";
  $("review-fatigue").value = review?.fatigue || "unknown";
  $("review-symptoms").value = review?.symptoms || "unknown";
  $("review-complete").checked = review?.workoutsComplete === true;
  $("review-notes").value = review?.notes || "";
  updatePreview();
  $("review-dialog").showModal();
}
function persistReview(apply) {
  const form = $("review-form");
  if (!form.reportValidity()) return;
  const r = currentReviewInput();
  const rec = computeAdjustment(selected, r);
  if (apply && !rec.distances) return;
  state.weeklyHealth = state.weeklyHealth.filter(
    (x) => x.weekStart !== r.weekStart,
  );
  state.weeklyHealth.push(r);
  if (apply) {
    state.overrides[weekStart(selected + 1)] = {
      distances: rec.distances,
      reason: rec.reason,
      fromWeek: selected + 1,
      mode: "manual",
    };
  }
  save();
  $("review-dialog").close();
  render();
  toast(apply ? `Week ${selected + 2} updated` : "Weekly review saved");
}
$("week-select").innerHTML = BLUEPRINT.map(
  (_, i) => `<option value="${i}">${formatWeek(i)}</option>`,
).join("");
$("week-select").addEventListener("change", (e) =>
  selectWeek(Number(e.target.value)),
);
$("previous-week").addEventListener("click", () => selectWeek(selected - 1));
$("next-week").addEventListener("click", () => selectWeek(selected + 1));
$("current-week").addEventListener("click", () => selectWeek(currentIndex()));
for (const unit of ["mi", "km"])
  $(`unit-${unit}`).addEventListener("click", () => {
    state.unit = unit;
    save();
    render();
  });
$("calendar-rows").addEventListener("click", (e) => {
  const row = e.target.closest("[data-week]");
  if (row) selectWeek(Number(row.dataset.week));
});
$("calendar-rows").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    const row = e.target.closest("[data-week]");
    if (row) {
      e.preventDefault();
      selectWeek(Number(row.dataset.week));
    }
  }
});
$("chart").addEventListener("click", (e) => {
  const button = e.target.closest("[data-chart-week]");
  if (button) selectWeek(Number(button.dataset.chartWeek));
});
$("workout-rows").addEventListener("click", (e) => {
  const b = e.target.closest("[data-session]");
  if (!b) return;
  const index = Number(b.dataset.session),
    date = addDays(weekStart(selected), OFFSETS[index]),
    existing = state.runs.find((r) => r.date === date);
  openRun(index, existing);
});
$("log-button").addEventListener("click", () => openRun());
$("run-form").addEventListener("submit", saveRun);
$("log-filter").addEventListener("change", renderRuns);
$("run-rows").addEventListener("click", (e) => {
  const edit = e.target.closest("[data-edit]"),
    del = e.target.closest("[data-delete]");
  if (edit)
    openRun(
      null,
      state.runs.find((r) => r.id === edit.dataset.edit),
    );
  if (del && confirm("Delete this run from the local tracker?")) {
    state.runs = state.runs.filter((r) => r.id !== del.dataset.delete);
    save();
    render();
    toast("Run deleted");
  }
});
$("import-button").addEventListener("click", () => {
  $("import-form").reset();
  $("import-error").textContent = "";
  $("import-dialog").showModal();
});
$("import-form").addEventListener("submit", handleImport);
$("export-button").addEventListener("click", exportData);
$("review-button").addEventListener("click", openReview);
$("review-form").addEventListener("input", updatePreview);
$("review-form").addEventListener("submit", (e) => {
  e.preventDefault();
  persistReview(true);
});
$("save-review").addEventListener("click", () => persistReview(false));
function setSpeed(speed) {
  state.speed = round(speed);
  save();
  renderSpeed();
}
$("treadmill-slider").addEventListener("input", (e) =>
  setSpeed(Number(e.target.value)),
);
document
  .querySelectorAll("[data-speed]")
  .forEach((b) =>
    b.addEventListener("click", () => setSpeed(Number(b.dataset.speed))),
  );
document
  .querySelectorAll("[data-close]")
  .forEach((b) =>
    b.addEventListener("click", () => $(b.dataset.close).close()),
  );
window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY) return;
  state = readLocalState() || freshState();
  render();
});
render();
