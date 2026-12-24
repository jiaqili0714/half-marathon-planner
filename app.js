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
  athlyticDaily: [],
  athlyticWorkouts: [],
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
function runSpeed(run) {
  return (run.miles * 60) / run.minutes;
}
function workoutStats(runs) {
  const miles = sum(runs.map((run) => run.miles));
  const minutes = sum(runs.map((run) => run.minutes));
  const withHeartRate = runs.filter((run) =>
    inRange(run.avgHeartRate, 30, 240),
  );
  const heartMinutes = sum(withHeartRate.map((run) => run.minutes));
  return {
    count: runs.length,
    miles,
    minutes,
    speed: minutes > 0 ? (miles * 60) / minutes : null,
    longest: Math.max(0, ...runs.map((run) => run.miles)),
    avgHeartRate:
      heartMinutes > 0
        ? sum(withHeartRate.map((run) => run.avgHeartRate * run.minutes)) /
          heartMinutes
        : null,
    heartRateCount: withHeartRate.length,
    heartRateSpeed:
      heartMinutes > 0
        ? (sum(withHeartRate.map((run) => run.miles)) * 60) / heartMinutes
        : null,
  };
}
function comparableHeartRate(runs, start) {
  const stats = workoutStats(runs);
  if (stats.avgHeartRate == null || stats.heartRateSpeed == null) return null;
  const earlier = state.runs.filter(
    (run) =>
      run.date < start &&
      run.date >= addDays(start, -42) &&
      inRange(run.avgHeartRate, 30, 240) &&
      Math.abs(runSpeed(run) - stats.heartRateSpeed) <= 0.35,
  );
  if (earlier.length < 2) return null;
  const previous = workoutStats(earlier);
  return {
    previous: previous.avgHeartRate,
    difference: stats.avgHeartRate - previous.avgHeartRate,
    count: earlier.length,
  };
}
function baselineRuns() {
  return state.runs.filter(
    (run) => run.date < START && run.date >= addDays(START, -14),
  );
}
function trainingSpeeds(runs, cautious = true) {
  const stats = workoutStats(runs);
  if (stats.count < 2 || !stats.speed) return [4.3, 4.6, 4.2, 4.6];
  const center = Math.max(3.3, Math.min(7, round(stats.speed)));
  const easyHigh = Math.min(7, round(center + (cautious ? 0 : 0.1)));
  const longHigh = Math.max(3, round(center - 0.1));
  return [
    Math.max(3, round(center - 0.3)),
    easyHigh,
    Math.max(3, round(center - 0.4)),
    longHigh,
  ];
}
function planSpeeds(i) {
  return (
    state.overrides[weekStart(i)]?.speeds || trainingSpeeds(baselineRuns())
  );
}
function speedText(i, j) {
  if (j === 2 && raceLabel(i)) return "Race effort";
  const speeds = planSpeeds(i);
  if (i === 14) return "4.0–4.3 mph";
  const [low, high] = j === 2 ? speeds.slice(2) : speeds.slice(0, 2);
  return `${low.toFixed(1)}–${high.toFixed(1)} mph`;
}
function matchSessions(i) {
  // Each real workout can be assigned to one planned session. Matching uses both
  // the scheduled day and intended distance, so swapped weekdays remain visible.
  const runs = weekRuns(i);
  const plan = distances(i);
  const candidates = [];
  for (const [runIndex, run] of runs.entries()) {
    for (let slot = 0; slot < 3; slot++) {
      if (plan[slot] <= 0) continue;
      const day = addDays(weekStart(i), OFFSETS[slot]);
      const cost =
        Math.abs(run.miles - plan[slot]) / Math.max(1, plan[slot]) +
        Math.abs(difference(run.date, day)) * 0.16;
      candidates.push({ runIndex, slot, cost });
    }
  }
  candidates.sort((a, b) => a.cost - b.cost);
  const matched = [null, null, null];
  const used = new Set();
  for (const { runIndex, slot } of candidates) {
    if (matched[slot] || used.has(runIndex)) continue;
    matched[slot] = runs[runIndex];
    used.add(runIndex);
  }
  return matched;
}
function renderWorkoutReview() {
  const preparing = selected === 0 && localToday() < START;
  const end = state.lastSync?.asOf || localToday();
  const start = preparing ? addDays(end, -6) : weekStart(selected);
  const rows = preparing
    ? state.runs.filter((run) => run.date >= start && run.date <= end)
    : weekRuns(selected);
  const stats = workoutStats(rows);
  const hr = comparableHeartRate(rows, start);
  const reviewed =
    reviewFor(selected)?.workoutsComplete === true &&
    localToday() > weekEnd(selected);
  const expected = total(selected);
  const matched = matchSessions(selected);
  const sessionsMet = matched.filter(
    (run, index) => run && run.miles >= distances(selected)[index] * 0.9,
  ).length;
  $("review-period").textContent = preparing
    ? `Recent baseline · ${fmtDate(start)}–${fmtDate(end)}`
    : `${formatWeek(selected)} · ${reviewed ? "Complete week" : "In progress / partial data"}`;
  const blocks = [
    [
      "Runs",
      stats.count ? String(stats.count) : "—",
      preparing
        ? "Recorded in last 7 days"
        : `${sessionsMet} / ${distances(selected).filter((m) => m > 0).length} distance goals met`,
    ],
    [
      "Avg pace",
      stats.minutes ? `${pace((stats.minutes * 60) / stats.miles)}/mi` : "—",
      stats.minutes
        ? `${pace((stats.minutes * 60) / (stats.miles * KM))}/km`
        : "",
    ],
    [
      "Avg speed",
      stats.speed != null ? `${stats.speed.toFixed(1)} mph` : "—",
      stats.speed != null ? `${(stats.speed * KM).toFixed(1)} km/h` : "",
    ],
    [
      "Avg HR",
      stats.avgHeartRate != null
        ? `${Math.round(stats.avgHeartRate)} bpm`
        : "—",
      `${stats.heartRateCount} of ${stats.count} runs with HR`,
    ],
    [
      "Distance",
      stats.count ? disp(stats.miles) : "—",
      stats.count ? disp(stats.miles, state.unit === "mi" ? "km" : "mi") : "",
    ],
    [
      "Longest",
      stats.count ? disp(stats.longest) : "—",
      stats.count ? disp(stats.longest, state.unit === "mi" ? "km" : "mi") : "",
    ],
  ];
  $("workout-metrics").innerHTML = blocks
    .map(
      ([label, value, note]) =>
        `<div><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`,
    )
    .join("");
  if (!stats.count) {
    $("performance-verdict").innerHTML =
      "<b>Awaiting workouts</b><p>Your synced workouts and heart-rate measurements will appear here.</p>";
    return;
  }
  const speedRange = planSpeeds(selected).slice(0, 2);
  const speedComment =
    stats.speed > speedRange[1] + 0.08
      ? `Average speed is above the easy target (${speedRange.map((n) => n.toFixed(1)).join("–")} mph). Keep easy effort conversational.`
      : stats.speed < speedRange[0] - 0.08
        ? `Average speed is below the easy target (${speedRange.map((n) => n.toFixed(1)).join("–")} mph). Comfortable effort and duration matter more than forcing a pace.`
        : `Average speed is within the easy target range (${speedRange.map((n) => n.toFixed(1)).join("–")} mph).`;
  const hrComment =
    stats.avgHeartRate == null
      ? "No reliable workout heart-rate averages yet."
      : hr
        ? `At a comparable speed, HR is ${Math.abs(Math.round(hr.difference))} bpm ${hr.difference >= 0 ? "higher" : "lower"} than ${hr.count} earlier measured runs (${Math.round(hr.previous)} bpm).`
        : "More similar-speed runs are needed to establish your personal heart-rate trend.";
  const ratio = expected > 0 ? stats.miles / expected : 0;
  const title = preparing
    ? "Baseline established"
    : expected === 0
      ? "Recovery week"
      : ratio >= 1.1
        ? "Above planned mileage"
        : ratio >= 0.9
          ? "On target"
          : reviewed
            ? "Below planned mileage"
            : "Building this week";
  const progress = preparing
    ? `${disp(stats.miles)} across ${stats.count} runs. `
    : expected > 0
      ? `${Math.round(ratio * 100)}% of planned mileage ${reviewed ? "for the completed week" : "so far"}. `
      : "";
  const projected =
    state.overrides[weekStart(selected)]?.mode === "automatic"
      ? " Your plan reflects the latest complete weekly review."
      : "";
  const effort = athlyticAverage(rows, "athlyticEffort");
  const effortComment = effort.count
    ? ` Athlytic effort averaged ${effort.average.toFixed(1)}/10 across ${effort.count} of ${stats.count} runs.`
    : "";
  $("performance-verdict").innerHTML =
    `<b>${title}</b><p>${progress}${speedComment}</p><p>${hrComment}${effortComment}${projected}</p>`;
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
  const matched = matchSessions(selected);
  $("workout-rows").innerHTML = distances(selected)
    .map((m, i) => {
      const day = addDays(weekStart(selected), OFFSETS[i]);
      const run = matched[i];
      const rest = m === 0;
      const actual = run
        ? `${dual(run.miles)}<span class="actual-note ${run.miles >= m * 0.9 ? "met" : ""}">${fmtDate(run.date)} · ${run.miles >= m * 0.9 ? "✓ Goal met" : "Below target"}</span>`
        : '<span class="dual-sub">—</span>';
      const avgSpeed = run
        ? `${runSpeed(run).toFixed(1)} mph<span class="dual-sub">${pace((run.minutes * 60) / run.miles)}/mi</span>`
        : "—";
      const avgHr =
        run?.avgHeartRate != null ? `${Math.round(run.avgHeartRate)} bpm` : "—";
      const effort =
        run?.athlyticEffort != null
          ? `<span class="dual-sub">Effort ${run.athlyticEffort.toFixed(1)}/10</span>`
          : "";
      return `<tr><td><span class="day-tag">${DAYS[i]}</span><span class="dual-sub">${fmtDate(day)}</span></td><td>${rest ? "Rest / reassess" : weekType(selected, i)}</td><td><span class="mobile-label">Plan · treadmill</span>${dual(m)}<span class="dual-sub target-speed">${rest ? "—" : speedText(selected, i)}</span></td><td><span class="mobile-label">Actual</span>${actual}</td><td><span class="mobile-label">Avg speed</span>${avgSpeed}</td><td><span class="mobile-label">Avg HR</span>${avgHr}${effort}</td></tr>`;
    })
    .join("");
  const override = state.overrides[weekStart(selected)];
  $("week-note").textContent = override
    ? `${override.forecast ? "Projected" : override.mode === "automatic" ? "Auto-adjusted" : "Adjusted"} after week ${override.fromWeek}: ${override.reason}`
    : raceLabel(selected)
      ? `${raceLabel(selected)} is on Sunday. Keep the preceding sessions easy.`
      : selected === 14
        ? "Recovery week after Cherry Blossom. Rest if soreness or fatigue persists."
        : [3, 7, 11].includes(selected)
          ? "Cutback week — lower mileage for adaptation and recovery."
          : "Actual workouts are matched by date and distance. All sessions should feel conversational.";
}
function renderCalendar() {
  $("calendar-rows").innerHTML = BLUEPRINT.map((_, i) => {
    const d = distances(i),
      logged = hasActual(i),
      race = raceLabel(i),
      adjusted = state.overrides[weekStart(i)];
    return `<tr data-week="${i}" tabindex="0" role="button" aria-label="${formatWeek(i)}" ${selected === i ? 'class="selected"' : ""}><td><b>W${i + 1}</b><span class="dual-sub">${fmtDate(weekStart(i))}–${fmtDate(weekEnd(i))}</span>${adjusted ? `<span class="adjusted">${adjusted.forecast ? "Projected" : adjusted.mode === "automatic" ? "Auto-adjusted" : "Adjusted"}</span>` : ""}</td>${d.map((m, j) => `<td>${j === 2 && race ? `<span class="race">${race}</span>` : ""}${dual(m)}</td>`).join("")}<td>${dual(total(i))}</td><td class="actual-cell ${logged ? "logged" : ""}">${logged ? dual(actual(i)) : '<span class="dual-sub">—</span>'}</td></tr>`;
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
    : "No runs recorded";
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
const CUTBACK_WEEKS = [3, 7, 11];
const MAX_WEEKLY_MILES = 24;
const MAX_LONG_RUN = 11.5;
function quarter(value) {
  return Math.floor((value + 1e-8) * 4) / 4;
}
function splitTraining(totalMiles, longMiles) {
  const total = quarter(totalMiles);
  const long = quarter(Math.min(longMiles, total * 0.52));
  if (total < 3 || long < 1) return [0, 0, 0];
  const first = quarter((total - long) / 2);
  const second = quarter(total - long - first);
  return first > 0 && second > 0 ? [first, second, long] : [0, 0, 0];
}
function athlyticWindow(start, end) {
  return state.athlyticDaily.filter(
    (record) => record.date >= start && record.date <= end,
  );
}
function athlyticAverage(records, key) {
  const values = records
    .map((record) => record[key])
    .filter((value) => typeof value === "number" && Number.isFinite(value));
  return {
    count: values.length,
    average: values.length ? sum(values) / values.length : null,
  };
}
function athlyticTrendWindow(start, end) {
  const recent = athlyticWindow(start, end);
  const prior = athlyticWindow(addDays(start, -28), addDays(start, -1));
  const recovery = athlyticAverage(recent, "recoveryPct");
  const priorRecovery = athlyticAverage(prior, "recoveryPct");
  const sleep = athlyticAverage(recent, "sleepQualityPct");
  const priorSleep = athlyticAverage(prior, "sleepQualityPct");
  const sleepHours = athlyticAverage(recent, "sleepHours");
  const completed = recent.filter((record) => record.dayEnded !== false);
  const aboveTarget = completed.filter(
    (record) =>
      Number.isFinite(record.exertion) &&
      Number.isFinite(record.targetExertionMax) &&
      record.exertion > record.targetExertionMax,
  ).length;
  const highLoadDays = completed.filter((record) =>
    ["high", "very high"].includes(record.trainingLoadRating?.toLowerCase()),
  ).length;
  // Use the runner's own recent history and Athlytic's supplied load labels.
  // This is a conservative planning signal, not a clinical assessment.
  const decliningRecovery =
    recovery.count >= 4 &&
    priorRecovery.count >= 7 &&
    recovery.average <= priorRecovery.average - 15;
  const decliningSleep =
    sleep.count >= 4 &&
    priorSleep.count >= 7 &&
    sleep.average <= priorSleep.average - 15;
  const concern =
    decliningRecovery ||
    decliningSleep ||
    aboveTarget >= 2 ||
    highLoadDays >= 2;
  return {
    recovery,
    sleep,
    sleepHours,
    aboveTarget,
    highLoadDays,
    concern,
    sustainedStrain:
      decliningRecovery && (aboveTarget >= 2 || highLoadDays >= 2),
  };
}
function athlyticTrend(i) {
  return athlyticTrendWindow(weekStart(i), weekEnd(i));
}
function renderAthlytic() {
  const region = $("athlytic-recovery");
  const relevant = state.athlyticDaily
    .filter(
      (record) =>
        record.date <= localToday() && record.date <= weekEnd(selected),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const latest = relevant[0];
  region.hidden = !latest;
  if (!latest) return;
  const recovery = relevant.find((record) => record.recoveryPct != null);
  const sleep = relevant.find(
    (record) => record.sleepQualityPct != null || record.sleepHours != null,
  );
  const exertion = relevant.find((record) => record.exertion != null);
  const load = relevant.find(
    (record) => record.trainingLoadRatio != null || record.trainingLoadRating,
  );
  const exportTime = latest.exportedAt
    ? new Date(latest.exportedAt).toLocaleString("en-US", {
        timeZone: "America/New_York",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }) + " ET"
    : fmtDate(latest.asOf || latest.date);
  $("athlytic-date").textContent = `Export ${exportTime}`;
  $("athlytic-value-recovery").textContent = recovery
    ? `${round(recovery.recoveryPct, 0)}%`
    : "—";
  $("athlytic-recovery-date").textContent = recovery
    ? fmtDate(recovery.date)
    : "Unavailable";
  $("athlytic-value-sleep").textContent =
    sleep?.sleepQualityPct != null
      ? `${round(sleep.sleepQualityPct, 0)}%`
      : "—";
  $("athlytic-sleep-duration").textContent = sleep
    ? [
        fmtDate(sleep.date),
        sleep.sleepHours != null
          ? `${sleep.sleepHours.toFixed(1)} h asleep`
          : null,
        sleep.sleepTargetHours != null
          ? `${sleep.sleepTargetHours.toFixed(1)} h target`
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "Unavailable";
  $("athlytic-value-exertion").textContent = exertion
    ? `${exertion.exertion.toFixed(1)}/10`
    : "—";
  $("athlytic-exertion-target").textContent = exertion
    ? [
        fmtDate(exertion.date),
        exertion.dayEnded === false ? "so far" : null,
        exertion.targetExertionMin != null && exertion.targetExertionMax != null
          ? `Target ${exertion.targetExertionMin.toFixed(1)}–${exertion.targetExertionMax.toFixed(1)}`
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "Unavailable";
  $("athlytic-value-load").textContent =
    load?.trainingLoadRatio != null
      ? `${load.trainingLoadRatio.toFixed(1)}×`
      : "—";
  $("athlytic-load-rating").textContent = load
    ? [load.trainingLoadRating, fmtDate(load.date)].filter(Boolean).join(" · ")
    : "Unavailable";
  const baseline = selected === 0 && localToday() < START;
  const week = baseline
    ? athlyticTrendWindow(addDays(latest.date, -6), latest.date)
    : athlyticTrend(selected);
  const details = [];
  if (week.recovery.count)
    details.push(
      `${baseline ? "7-day" : "Weekly"} recovery ${round(week.recovery.average, 0)}% (${week.recovery.count}/7 days)`,
    );
  if (week.sleep.count)
    details.push(
      `Sleep quality ${round(week.sleep.average, 0)}% (${week.sleep.count}/7 days)`,
    );
  if (week.aboveTarget)
    details.push(`${week.aboveTarget} days above target exertion`);
  if (week.highLoadDays)
    details.push(`${week.highLoadDays} completed days rated high load`);
  if (week.concern)
    details.push("Recovery/load trend suggests holding or easing training.");
  $("athlytic-weekly-note").textContent = details.join(" · ");
}
function recoveryAssessment(i, review) {
  const runs = weekRuns(i);
  const stats = workoutStats(runs);
  const priorRhr = olderMetric(i, "rhr");
  const priorHrv = olderMetric(i, "hrv");
  const hrTrend = comparableHeartRate(runs, weekStart(i));
  const highRhr =
    review.rhr != null && priorRhr != null && review.rhr >= priorRhr + 5;
  const lowHrv =
    review.hrv != null && priorHrv > 0 && review.hrv < priorHrv * 0.8;
  const athlytic = athlyticTrend(i);
  const sleepHours =
    review.sleep ??
    (athlytic.sleepHours.count >= 4 ? athlytic.sleepHours.average : null);
  const lowSleep = sleepHours != null && sleepHours < 6;
  const elevatedWorkoutHr = hrTrend != null && hrTrend.difference >= 7;
  const flags = [highRhr, lowHrv, lowSleep, elevatedWorkoutHr].filter(
    Boolean,
  ).length;
  const comparable = [
    review.rhr != null && priorRhr != null,
    review.hrv != null && priorHrv > 0,
    sleepHours != null,
    hrTrend != null,
  ].filter(Boolean).length;
  // Recovery is derived partly from HRV/RHR, so Athlytic does not add a
  // second count of the same raw signals. It may corroborate a need to hold.
  const tired =
    review.fatigue === "high" || flags >= 2 || athlytic.sustainedStrain;
  const cautious = comparable < 2 || flags > 0 || athlytic.concern;
  const planned = total(i);
  const below = planned > 0 && stats.miles < planned * 0.8;
  const pain = review.symptoms === "pain" || runs.some((run) => run.pain);
  const abovePlan = planned > 0 && stats.miles >= planned * 1.1;
  const sustainedProgress =
    planned > 0 &&
    stats.miles >= planned * 0.9 &&
    stats.miles >= sum(BLUEPRINT[i]) * 1.1;
  const expanded =
    !tired &&
    !cautious &&
    !pain &&
    stats.count >= 3 &&
    (abovePlan || sustainedProgress) &&
    stats.longest >= distances(i)[2] * 0.9;
  // A successfully completed cutback week can return to a verified earlier peak.
  const priorBuild =
    CUTBACK_WEEKS.includes(i) &&
    !tired &&
    !cautious &&
    !pain &&
    stats.miles >= planned * 0.9
      ? [i - 1, i - 2, i - 3]
          .filter(
            (j) =>
              j >= 0 &&
              !CUTBACK_WEEKS.includes(j) &&
              reviewFor(j)?.workoutsComplete,
          )
          .map((j) => workoutStats(weekRuns(j)))
      : [];
  const loadAnchor = Math.max(
    stats.miles,
    ...priorBuild.map((previous) => previous.miles),
  );
  const longAnchor = Math.max(
    stats.longest,
    ...priorBuild.map((previous) => previous.longest),
  );
  return {
    runs,
    stats,
    tired,
    cautious,
    below,
    pain,
    expanded,
    loadAnchor,
    longAnchor,
    athlyticConcern: athlytic.concern,
  };
}
function computeAdjustment(i, review, automatic = false) {
  if (i === BLUEPRINT.length - 1)
    return {
      title: "Race week complete",
      reason: "After the half, prioritize recovery and review your race.",
      distances: null,
    };
  const next = i + 1,
    base = BLUEPRINT[next];
  const assessment = recoveryAssessment(i, review);
  const { stats, tired, cautious, below, pain, expanded } = assessment;
  const paused = pain ? [0, 0, raceLabel(next) ? base[2] : 0] : null;
  if (pain)
    return {
      title: "Pause and assess symptoms",
      reason:
        "Avoid increasing training while pain or unusual symptoms persist. Reassess race participation and seek appropriate medical advice.",
      distances: automatic ? paused : null,
    };
  if (localToday() <= weekEnd(i) || !review.workoutsComplete)
    return {
      title: "Complete the week first",
      reason:
        "Current workout coverage is incomplete. The future plan remains provisional until the week is verified.",
      distances: null,
    };
  if (
    !automatic &&
    (review.symptoms !== "none" || !["normal", "high"].includes(review.fatigue))
  )
    return {
      title: "Check how you feel",
      reason: "Record fatigue and any symptoms to make a manual adjustment.",
      distances: null,
    };
  if (!stats.count)
    return {
      title: "Review your return to running",
      reason:
        "No runs were recorded in the complete week. Reassess a comfortable starting load.",
      distances: automatic ? [0, 0, raceLabel(next) ? base[2] : 0] : null,
    };
  const limited = tired || cautious || below;
  const speeds = trainingSpeeds(assessment.runs, limited);
  if (raceLabel(next)) {
    const reassess = limited || review.symptoms !== "none";
    return {
      title: "Race readiness check",
      reason: reassess
        ? "Keep the lead-in runs short and easy. Reassess race readiness from recovery and symptoms."
        : "Keep the pre-race runs easy and preserve the race date and distance.",
      distances: [
        reassess ? Math.min(base[0], 2) : base[0],
        reassess ? Math.min(base[1], 2) : base[1],
        base[2],
      ],
      speeds,
    };
  }
  const growth = tired ? 0.85 : limited ? 1 : 1.08;
  const previousProjection = distances(next);
  const supportedLoad = limited ? stats.miles : assessment.loadAnchor;
  const supportedLong = limited ? stats.longest : assessment.longAnchor;
  let target = Math.min(
    MAX_WEEKLY_MILES,
    supportedLoad * growth,
    expanded ? MAX_WEEKLY_MILES : Math.max(sum(base), sum(previousProjection)),
  );
  let longest = Math.min(
    MAX_LONG_RUN,
    supportedLong + (limited ? 0 : 0.85),
    expanded ? MAX_LONG_RUN : Math.max(base[2], previousProjection[2]),
  );
  if (CUTBACK_WEEKS.includes(next)) {
    target = Math.min(target, stats.miles * 0.78);
    longest = Math.min(longest, stats.longest * 0.8);
  }
  if (next === 14 || next === 15) {
    target = Math.min(target, sum(base));
    longest = Math.min(longest, base[2]);
  }
  const adjusted = splitTraining(target, longest);
  const reason = tired
    ? "Recovery trends or reported fatigue support a lighter week. " +
      (assessment.athlyticConcern
        ? "Athlytic also shows a sustained recovery or load change."
        : "")
    : below
      ? "Recorded mileage was below plan. Rebuild from the completed volume."
      : cautious
        ? assessment.athlyticConcern
          ? "Athlytic recovery, sleep, or exertion trends shifted. Hold or ease mileage while monitoring recovery."
          : "Recovery evidence is limited or changed. Maintain or reduce the completed mileage."
        : expanded
          ? "Mileage exceeded the plan and measured recovery supports a gradual increase."
          : "Build gradually from the completed mileage and longest run.";
  return {
    title: expanded
      ? "Reproject above-plan performance"
      : limited
        ? "Adjust recovery and volume"
        : "Adapt training volume",
    reason,
    distances: adjusted,
    speeds,
  };
}
function projectCalendar(i, review, automatic = true) {
  const decision = computeAdjustment(i, review, automatic);
  if (!decision.distances) return { updated: [], decision };
  const first = i + 1;
  const current = currentIndex();
  const changed = [];
  const firstPlan = decision.distances;
  const paused =
    sum(firstPlan) === 0 || (firstPlan[0] === 0 && firstPlan[1] === 0);
  const scale = paused
    ? 1
    : Math.max(0.45, Math.min(1.55, sum(firstPlan) / sum(BLUEPRINT[first])));
  const assessment = recoveryAssessment(i, review);
  const recoveryWeek = CUTBACK_WEEKS.includes(first);
  let peakTotal = recoveryWeek ? assessment.stats.miles : sum(firstPlan);
  let peakLong = recoveryWeek ? assessment.stats.longest : firstPlan[2];
  const speeds = decision.speeds || planSpeeds(i);
  for (let j = first; j < BLUEPRINT.length; j++) {
    const base = BLUEPRINT[j];
    const original = state.overrides[weekStart(j)];
    if (j < current || (j === current && weekRuns(j).length > 0 && automatic))
      continue;
    if (original && original.mode === "manual" && (automatic || j !== first)) {
      if (!raceLabel(j) && !CUTBACK_WEEKS.includes(j)) {
        peakTotal = sum(original.distances);
        peakLong = original.distances[2];
      }
      continue;
    }
    let nextPlan;
    let reason;
    if (j === first) {
      nextPlan = firstPlan.slice();
      reason = decision.reason;
    } else if (paused) {
      nextPlan = base.slice();
      reason =
        "Provisional calendar pending a recovery review. Reassess before resuming mileage.";
    } else if (raceLabel(j)) {
      const needsReview = peakLong < (j === 13 ? 8 : 9.5);
      nextPlan = [
        Math.min(base[0], needsReview ? 2 : base[0]),
        Math.min(base[1], needsReview ? 2 : base[1]),
        base[2],
      ];
      reason = needsReview
        ? "Race distance is fixed. Reassess readiness based on achieved long runs."
        : "Race date and distance preserved with easy lead-in sessions.";
    } else if (j === 14 || j === 15) {
      nextPlan = splitTraining(
        Math.min(sum(base), sum(base) * scale),
        Math.min(base[2], base[2] * scale),
      );
      reason =
        j === 14
          ? "Recovery after Cherry Blossom."
          : "Easy bridge week before the half marathon taper.";
    } else {
      const cutback = CUTBACK_WEEKS.includes(j);
      const desired = Math.min(
        MAX_WEEKLY_MILES,
        sum(base) * scale,
        peakTotal * (cutback ? 0.78 : 1.08),
      );
      const longDesired = Math.min(
        MAX_LONG_RUN,
        base[2] * scale,
        cutback ? peakLong * 0.8 : peakLong + 0.85,
      );
      nextPlan = splitTraining(desired, longDesired);
      if (!cutback) {
        peakTotal = sum(nextPlan);
        peakLong = nextPlan[2];
      }
      reason = cutback
        ? "Projected cutback week to support recovery."
        : "Projected from the latest completed week, with gradual volume and long-run progression.";
    }
    state.overrides[weekStart(j)] = {
      distances: nextPlan,
      reason,
      fromWeek: i + 1,
      mode: automatic || j !== first ? "automatic" : "manual",
      forecast: j !== current,
      speeds,
    };
    changed.push(j + 1);
  }
  return { updated: changed, decision };
}
function renderRecovery() {
  const review = reviewFor(selected);
  const fallback =
    state.weeklyHealth
      .filter((r) => r.weekStart <= weekStart(selected))
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0] ||
    state.baseline;
  const data =
    selected === 0 && localToday() < START && state.baseline
      ? state.baseline
      : review || fallback;
  for (const [id, key] of [
    ["rhr", "rhr"],
    ["hrv", "hrv"],
    ["sleep", "sleep"],
    ["vo2", "vo2"],
  ])
    $(id).textContent = data?.[key] != null ? round(data[key]) : "—";
  $("health-status").textContent = review
    ? `Week ${selected + 1} · ${review.workoutsComplete ? "Complete measured week" : "Partial Health data"}${review.asOf ? ` · ${fmtDate(review.asOf)}` : ""}`
    : fallback
      ? `Latest available: ${data.period || fmtDate(data.weekStart)} · not this week's measurements`
      : "No Health data imported";
  const rec = review
    ? computeAdjustment(selected, review, review.automatic === true)
    : null;
  const sync = state.lastSync;
  $("sync-status").textContent = sync
    ? `Health updated ${sync.syncedAt ? new Date(sync.syncedAt).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : fmtDate(sync.asOf)} ET · ${sync.message}`
    : "Health sync · 9 AM and 9 PM ET";
  $("sync-status").dataset.state = sync?.status || "waiting";
  $("sync-status").dataset.asOf = sync?.asOf || "";
  $("sync-status").dataset.coveredDays = JSON.stringify(
    state.weeklyHealth.flatMap((record) =>
      record.workoutsComplete
        ? Array.from({ length: 7 }, (_, day) => addDays(record.weekStart, day))
        : record.coveredDays || [],
    ),
  );
  $("recommendation").innerHTML = rec
    ? `<b>${text(rec.title)}</b><p>${text(rec.reason)}</p>`
    : "<b>Recommendation</b><p>Daily sync updates performance. Full weekly reviews reproject the remaining calendar.</p>";
}
function renderSpeed() {
  const s = state.speed;
  $("speed-value").textContent = s.toFixed(1);
  $("speed-pace").textContent =
    `${pace(3600 / s)}/mi · ${pace(3600 / (s * KM))}/km · ${round(s * KM)} km/h`;
  $("treadmill-slider").value = String(s);
  $("speed-guidance").textContent =
    `Easy: ${speedText(selected, 0)} · Long: ${selected === 13 || selected === 16 ? "race effort" : speedText(selected, 2)}. Use conversational effort.`;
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
  const showEffort = rows.some((r) => r.athlyticEffort != null);
  $("athlytic-effort-column").hidden = !showEffort;
  $("run-summary").textContent = rows.length
    ? `${rows.length} run${rows.length === 1 ? "" : "s"} · ${disp(sum(rows.map((r) => r.miles)))} / ${disp(sum(rows.map((r) => r.miles)), state.unit === "mi" ? "km" : "mi")}`
    : "Waiting for Health workout data.";
  $("run-rows").innerHTML = rows.length
    ? rows
        .map(
          (r) =>
            `<tr><td>${fmtDate(r.date)} <span class="dual-sub">${r.date.slice(0, 4)}</span></td><td>${text(r.type || "Run")}${r.pain ? '<span class="dual-sub">Symptoms recorded</span>' : ""}</td><td>${dual(r.miles)}</td><td>${duration(r.minutes)}</td><td>${pace((r.minutes * 60) / r.miles)}/mi<span class="dual-sub">${pace((r.minutes * 60) / (r.miles * KM))}/km</span></td><td>${runSpeed(r).toFixed(1)} mph<span class="dual-sub">${(runSpeed(r) * KM).toFixed(1)} km/h</span></td><td>${r.avgHeartRate != null ? `${Math.round(r.avgHeartRate)} bpm` : "—"}</td>${showEffort ? `<td>${r.athlyticEffort != null ? `${r.athlyticEffort.toFixed(1)}/10` : "—"}</td>` : ""}</tr>`,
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
  renderAthlytic();
  renderWorkoutReview();
  renderSpeed();
  renderRuns();
}
function numOrNull(id) {
  const v = $(id).value;
  return v === "" ? null : Number(v);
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
  if (record.weekStart && Array.isArray(raw.coveredDays)) {
    record.coveredDays = [
      ...new Set(
        raw.coveredDays.filter(
          (day) =>
            validDate(day) &&
            day >= record.weekStart &&
            day <= addDays(record.weekStart, 6) &&
            day < localToday(),
        ),
      ),
    ].sort();
    if (record.coveredDays.length === 7) record.workoutsComplete = true;
  }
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
    start:
      typeof r.start === "string" &&
      r.start.slice(0, 10) === r.date &&
      !Number.isNaN(Date.parse(r.start))
        ? r.start
        : null,
    athlyticEffort: inRange(r.athlyticEffort, 0, 10)
      ? round(r.athlyticEffort, 1)
      : null,
    avgHeartRate: inRange(r.avgHeartRate, 30, 240)
      ? round(r.avgHeartRate, 1)
      : null,
    effort: inRange(r.effort, 1, 10) ? r.effort : null,
    pain: r.pain === true,
    notes: typeof r.notes === "string" ? r.notes.slice(0, 500) : "",
  };
}
function cleanAthlytic(record) {
  if (!record || !validDate(record.date) || record.date > localToday())
    throw Error("Athlytic records need a valid local date.");
  const cleaned = { date: record.date };
  if (
    validDate(record.asOf) &&
    record.asOf >= record.date &&
    record.asOf <= localToday()
  )
    cleaned.asOf = record.asOf;
  const exportedAt = athlyticExportTime(record, cleaned.asOf);
  if (exportedAt) cleaned.exportedAt = exportedAt;
  for (const [key, min, max] of [
    ["recoveryPct", 0, 100],
    ["sleepQualityPct", 0, 100],
    ["sleepHours", 0, 24],
    ["sleepTargetHours", 0, 24],
    ["sleepPerformancePct", 0, 100],
    ["trainingLoadRatio", 0, 100],
    ["shortTermLoad", 0, 100000],
    ["longTermLoad", 0, 100000],
    ["dailyTrimp", 0, 100000],
    ["exertion", 0, 10],
    ["targetExertionMin", 0, 10],
    ["targetExertionMax", 0, 10],
  ]) {
    if (record[key] == null) continue;
    if (!inRange(record[key], min, max))
      throw Error(`Invalid Athlytic ${key} value.`);
    cleaned[key] = round(record[key], 2);
  }
  if (
    cleaned.targetExertionMin != null &&
    cleaned.targetExertionMax != null &&
    cleaned.targetExertionMin > cleaned.targetExertionMax
  )
    throw Error("Athlytic target exertion range is invalid.");
  if (typeof record.dayEnded === "boolean") cleaned.dayEnded = record.dayEnded;
  if (typeof record.trainingLoadRating === "string")
    cleaned.trainingLoadRating = record.trainingLoadRating.slice(0, 60);
  return cleaned;
}
function athlyticExportTime(record, asOf) {
  const time = record.exportedAt;
  return typeof time === "string" &&
    time.slice(0, 10) === asOf &&
    /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(time) &&
    Number.isFinite(Date.parse(time))
    ? time
    : null;
}
function olderAthlyticExport(previous, incoming) {
  if (previous.asOf && !incoming.asOf) return true;
  if (previous.asOf && incoming.asOf && previous.asOf !== incoming.asOf)
    return previous.asOf > incoming.asOf;
  return Boolean(
    previous.exportedAt &&
      (!incoming.exportedAt ||
        Date.parse(previous.exportedAt) > Date.parse(incoming.exportedAt)),
  );
}
function cleanAthlyticWorkout(workout) {
  if (
    !workout ||
    !validDate(workout.date) ||
    workout.date > localToday() ||
    typeof workout.start !== "string" ||
    workout.start.slice(0, 10) !== workout.date ||
    Number.isNaN(Date.parse(workout.start)) ||
    !inRange(workout.miles, 0.001, 100) ||
    !inRange(workout.minutes, 0.1, 1440) ||
    !inRange(workout.effort, 0, 10)
  )
    throw Error("Invalid Athlytic workout effort record.");
  const asOf =
    validDate(workout.asOf) &&
    workout.asOf >= workout.date &&
    workout.asOf <= localToday()
      ? workout.asOf
      : null;
  return {
    date: workout.date,
    start: workout.start,
    miles: workout.miles,
    minutes: workout.minutes,
    effort: round(workout.effort, 1),
    asOf,
    exportedAt: athlyticExportTime(workout, asOf),
  };
}
function mergeAthlyticWorkouts(incoming) {
  for (const workout of incoming) {
    const index = state.athlyticWorkouts.findIndex(
      (existing) => existing.start === workout.start,
    );
    if (index === -1) state.athlyticWorkouts.push(workout);
    else if (!olderAthlyticExport(state.athlyticWorkouts[index], workout))
      state.athlyticWorkouts[index] = workout;
  }
  for (const workout of state.athlyticWorkouts) {
    const exact = state.runs.filter(
      (run) =>
        run.start &&
        Math.abs(Date.parse(run.start) - Date.parse(workout.start)) <= 2000,
    );
    const candidates = exact.length
      ? exact
      : state.runs.filter(
          (run) =>
            !run.start &&
            run.date === workout.date &&
            Math.abs(run.miles - workout.miles) < 0.02 &&
            Math.abs(run.minutes - workout.minutes) <= 0.6,
        );
    // Do not attach a vendor score to an ambiguous or approximate workout.
    if (candidates.length === 1) candidates[0].athlyticEffort = workout.effort;
  }
}
function parseImport(value) {
  const data = JSON.parse(value);
  if (!data || data.schemaVersion !== 1 || typeof data !== "object")
    throw Error("Expected a Half Ready JSON file with schemaVersion: 1.");
  if (
    !Array.isArray(data.runs) &&
    !Array.isArray(data.weeklyHealth) &&
    !Array.isArray(data.athlyticDaily) &&
    !Array.isArray(data.athlyticWorkouts) &&
    !data.baseline
  )
    throw Error("No workouts, recovery data, or baseline provided.");
  const runs = (data.runs || []).map(cleanRun);
  const weekly = (data.weeklyHealth || []).map((r) => {
    const c = cleanHealth(r);
    if (!c.weekStart) throw Error("Each weeklyHealth record needs weekStart.");
    return c;
  });
  const athlytic = (data.athlyticDaily || [])
    .map(cleanAthlytic)
    .filter((record) =>
      Object.keys(record).some(
        (key) => !["date", "asOf", "exportedAt", "dayEnded"].includes(key),
      ),
    );
  const athlyticWorkouts = (data.athlyticWorkouts || []).map(
    cleanAthlyticWorkout,
  );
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
      forecast: val.forecast === true,
      speeds:
        Array.isArray(val.speeds) &&
        val.speeds.length === 4 &&
        val.speeds.every((speed) => inRange(speed, 3, 7))
          ? val.speeds.map((speed) => round(speed))
          : undefined,
    };
  }
  let healthSync = null;
  if (data.healthSync !== undefined) {
    const sync = data.healthSync;
    if (
      !sync ||
      !validDate(sync.asOf) ||
      sync.asOf > localToday() ||
      !["baseline", "weekly", "daily"].includes(sync.kind)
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
    if (
      sync.kind === "daily" &&
      (!validDate(sync.weekStart) ||
        difference(sync.weekStart, START) % 7 !== 0 ||
        difference(sync.asOf, sync.weekStart) < 0 ||
        difference(sync.asOf, sync.weekStart) > 6 ||
        sync.completedWeekStart !== addDays(sync.weekStart, -7))
    ) {
      throw Error("Daily Health sync needs current and previous Monday dates.");
    }
    healthSync = {
      kind: sync.kind,
      asOf: sync.asOf,
      weekStart: sync.kind === "baseline" ? null : sync.weekStart,
      completedWeekStart:
        sync.kind === "daily"
          ? sync.completedWeekStart
          : sync.kind === "weekly"
            ? sync.weekStart
            : null,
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
          syncedAt:
            typeof savedSync.syncedAt === "string" &&
            !Number.isNaN(Date.parse(savedSync.syncedAt))
              ? savedSync.syncedAt
              : null,
          status: savedSync.status,
          message: savedSync.message.slice(0, 250),
          kind: savedSync.kind,
          weekStart: validDate(savedSync.weekStart)
            ? savedSync.weekStart
            : null,
          updatedWeek: inRange(savedSync.updatedWeek, 1, 17)
            ? savedSync.updatedWeek
            : null,
          completedWeekStart: validDate(savedSync.completedWeekStart)
            ? savedSync.completedWeekStart
            : null,
        }
      : null;
  return {
    runs,
    weekly,
    athlytic,
    athlyticWorkouts,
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
        // A later sync may fill previously missing heart-rate samples.
        if (r.avgHeartRate != null) existing.avgHeartRate = r.avgHeartRate;
        if (r.start) existing.start = r.start;
        if (r.athlyticEffort != null)
          existing.athlyticEffort = r.athlyticEffort;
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
      const coveredDays = [
        ...new Set([
          ...(old.coveredDays || []),
          ...(incoming.coveredDays || []),
        ]),
      ].sort();
      state.weeklyHealth[i] = {
        ...old,
        ...incoming,
        coveredDays,
        workoutsComplete:
          coveredDays.length === 7 ||
          (incoming.workoutsComplete ?? old.workoutsComplete),
        fatigue: old.fatigue ?? incoming.fatigue,
        symptoms: old.symptoms ?? incoming.symptoms,
        notes: old.notes || incoming.notes,
      };
    }
  }
  for (const record of data.athlytic || []) {
    const index = state.athlyticDaily.findIndex(
      (existing) => existing.date === record.date,
    );
    if (index === -1) state.athlyticDaily.push(record);
    else {
      const previous = state.athlyticDaily[index];
      if (olderAthlyticExport(previous, record)) continue;
      state.athlyticDaily[index] = {
        ...previous,
        ...record,
        exportedAt: record.exportedAt || null,
        dayEnded: previous.dayEnded === true || record.dayEnded === true,
      };
    }
  }
  mergeAthlyticWorkouts(data.athlyticWorkouts || []);
  if (
    data.baseline &&
    !staleSync &&
    (!state.baseline?.asOf ||
      !data.baseline.asOf ||
      data.baseline.asOf >= state.baseline.asOf)
  ) {
    state.baseline = { ...state.baseline, ...data.baseline };
  }
  for (const [key, override] of Object.entries(data.overrides)) {
    if (data.healthSync && state.overrides[key]?.mode === "manual") continue;
    state.overrides[key] = override;
  }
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
    state.lastSync = {
      ...sync,
      syncedAt: new Date().toISOString(),
      status,
      message,
      updatedWeek,
    };
    return state.lastSync;
  };
  if (sync.kind === "baseline") return finish("synced", "Baseline refreshed");
  const completed = sync.completedWeekStart;
  const i = difference(completed, START) / 7;
  const review = state.weeklyHealth.find(
    (record) => record.weekStart === completed,
  );
  if (i < 0)
    return finish("synced", "Workouts refreshed · initial plan retained");
  if (!review?.workoutsComplete || localToday() <= addDays(completed, 6))
    return finish(
      "partial",
      "Workouts refreshed · previous week incomplete, future calendar held",
    );
  if (i >= BLUEPRINT.length - 1 || localToday() > RACE)
    return finish("synced", "Race week reviewed · recovery next");
  if (i + 1 !== currentIndex())
    return finish(
      "synced",
      "Historical workouts synced · completed plans retained",
    );
  review.automatic = true;
  const projection = projectCalendar(i, review, true);
  if (!projection.updated.length)
    return finish(
      "synced",
      "Workouts refreshed · current manual or started plans retained",
    );
  const first = projection.updated[0],
    last = projection.updated[projection.updated.length - 1];
  return finish(
    "synced",
    `Week ${i + 1} reviewed · weeks ${first}–${last} reprojected`,
    first,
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
          : data.athlytic.length
            ? `Athlytic data updated · ${data.athlytic.length} day${data.athlytic.length === 1 ? "" : "s"}`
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
  if (apply) projectCalendar(selected, r, false);
  save();
  $("review-dialog").close();
  render();
  toast(apply ? "Remaining calendar updated" : "Weekly review saved");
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
$("log-filter").addEventListener("change", renderRuns);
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
