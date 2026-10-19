"use strict";

/*
 * Personal Productivity Dashboard — client logic.
 * Three independent features, all plain vanilla JS (no build step):
 *   1. Daily motivation quote — chosen deterministically from the date out of a
 *      built-in array, so it is stable all day and rotates the next day.
 *   2. Current weather — Open-Meteo (no API key), geolocation with a NYC fallback.
 *   3. Task tracker — add / complete / delete, persisted in localStorage, with a
 *      colorful progress bar that recolors as completion rises.
 */

/* ============================================================
 * Feature 1 — Daily motivation quote
 * ============================================================ */

/** Built-in motivational quotes (text + author). Fully offline, no API. */
const QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "Well done is better than well said.", author: "Benjamin Franklin" },
  { text: "The future depends on what you do today.", author: "Mahatma Gandhi" },
  { text: "Quality is not an act, it is a habit.", author: "Aristotle" },
  { text: "Done is better than perfect.", author: "Sheryl Sandberg" },
  { text: "Start where you are. Use what you have. Do what you can.", author: "Arthur Ashe" },
  { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
  { text: "Little by little, one travels far.", author: "J.R.R. Tolkien" },
  { text: "Discipline is the bridge between goals and accomplishment.", author: "Jim Rohn" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
  { text: "The way to get started is to quit talking and begin doing.", author: "Walt Disney" },
  { text: "Simplicity is the ultimate sophistication.", author: "Leonardo da Vinci" },
  { text: "What we fear doing most is usually what we most need to do.", author: "Tim Ferriss" },
  { text: "Either you run the day or the day runs you.", author: "Jim Rohn" },
  { text: "The best way to predict the future is to create it.", author: "Peter Drucker" },
  { text: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier" },
  { text: "Do the hard jobs first. The easy jobs will take care of themselves.", author: "Dale Carnegie" },
  { text: "Motivation gets you going, but discipline keeps you growing.", author: "John C. Maxwell" },
  { text: "Great things are done by a series of small things brought together.", author: "Vincent van Gogh" },
  { text: "If you spend too long thinking about a thing, you will never get it done.", author: "Bruce Lee" },
];

/** Element references for the quote card. */
const quoteTextEl = document.getElementById("quote-text");
const quoteAuthorEl = document.getElementById("quote-author");

/**
 * Day of the year (1..366) for the given date, based on local time.
 * Computed as the whole-day difference between the date and Jan 1 of its year.
 */
function dayOfYear(date) {
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((startOfDay - startOfYear) / msPerDay) + 1;
}

/**
 * Pick the quote for a given day deterministically: same quote all day, rotates
 * the next day. Never uses Math.random, so reloads do not change the quote.
 */
function quoteForDate(date) {
  const index = (dayOfYear(date) - 1) % QUOTES.length;
  return QUOTES[index];
}

/** Render today's quote into the quote card. */
function renderQuoteOfTheDay() {
  const quote = quoteForDate(new Date());
  quoteTextEl.textContent = quote.text;
  quoteAuthorEl.textContent = quote.author;
}

/* ============================================================
 * Feature 2 — Current weather (Open-Meteo)
 * ============================================================ */

const WEATHER_API = "https://api.open-meteo.com/v1/forecast";
const NYC = { lat: 40.7128, lon: -74.006, label: "New York City (default)" };

/** Element references for the weather card. */
const weatherStatusEl = document.getElementById("weather-status");
const weatherBodyEl = document.getElementById("weather-body");
const weatherIconEl = document.getElementById("weather-icon");
const weatherTempEl = document.getElementById("weather-temp");
const weatherTempSecondaryEl = document.getElementById("weather-temp-secondary");
const weatherConditionEl = document.getElementById("weather-condition");
const weatherLocationEl = document.getElementById("weather-location");
const unitToggleBtn = document.getElementById("unit-toggle");

// Weather state: Celsius temperature (source of truth), the current display unit,
// and the most recent location label.
let currentTempC = null;
let currentUnit = "C"; // "C" or "F"
let currentLocationLabel = "";

/**
 * Map a WMO weather code to a human label + emoji.
 * Ranges: 0 clear; 1-3 partly cloudy; 45/48 fog; 51-67 rain/drizzle;
 * 71-77 snow; 80-82 rain showers; 95-99 thunderstorm; else Unknown.
 */
function describeWeather(code) {
  if (code === 0) return { label: "Clear sky", emoji: "\u2600\uFE0F" };
  if (code >= 1 && code <= 3) return { label: "Partly cloudy", emoji: "\u26C5" };
  if (code === 45 || code === 48) return { label: "Fog", emoji: "\uD83C\uDF2B\uFE0F" };
  if (code >= 51 && code <= 67) return { label: "Rain / drizzle", emoji: "\uD83C\uDF27\uFE0F" };
  if (code >= 71 && code <= 77) return { label: "Snow", emoji: "\u2744\uFE0F" };
  if (code >= 80 && code <= 82) return { label: "Rain showers", emoji: "\uD83C\uDF26\uFE0F" };
  if (code >= 95 && code <= 99) return { label: "Thunderstorm", emoji: "\u26C8\uFE0F" };
  return { label: "Unknown", emoji: "\uD83C\uDF21\uFE0F" };
}

/** Celsius -> Fahrenheit. */
function toFahrenheit(celsius) {
  return (celsius * 9) / 5 + 32;
}

/** Show a weather status / error message and hide the weather body. */
function setWeatherStatus(message, isError = false) {
  weatherStatusEl.textContent = message || "";
  weatherStatusEl.hidden = !message;
  weatherStatusEl.classList.toggle("status--error", Boolean(isError));
  if (message) weatherBodyEl.hidden = true;
}

/** Render the stored weather using the active unit (primary) + the other (secondary). */
function renderWeather() {
  if (currentTempC === null) return;

  const tempC = Math.round(currentTempC);
  const tempF = Math.round(toFahrenheit(currentTempC));

  if (currentUnit === "C") {
    weatherTempEl.textContent = `${tempC}\u00B0C`;
    weatherTempSecondaryEl.textContent = `${tempF}\u00B0F`;
    unitToggleBtn.textContent = "Show \u00B0F";
  } else {
    weatherTempEl.textContent = `${tempF}\u00B0F`;
    weatherTempSecondaryEl.textContent = `${tempC}\u00B0C`;
    unitToggleBtn.textContent = "Show \u00B0C";
  }

  weatherLocationEl.textContent = currentLocationLabel;
}

/**
 * Fetch current weather for coordinates and render it. Guards the JSON shape and
 * surfaces a friendly message in the status region on any failure.
 */
async function fetchWeather(lat, lon, label) {
  setWeatherStatus("Loading weather\u2026");

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current_weather: "true",
  });

  try {
    const res = await fetch(`${WEATHER_API}?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json().catch(() => null);
    const current = data && typeof data === "object" ? data.current_weather : null;

    if (!current || typeof current.temperature !== "number") {
      throw new Error("Unexpected response");
    }

    currentTempC = current.temperature;
    currentLocationLabel = label;

    const { label: conditionLabel, emoji } = describeWeather(current.weathercode);
    weatherIconEl.textContent = emoji;
    weatherConditionEl.textContent = conditionLabel;

    setWeatherStatus("");
    weatherBodyEl.hidden = false;
    renderWeather();
  } catch (err) {
    setWeatherStatus("Couldn't load the weather right now. Please try again later.", true);
  }
}

/**
 * On load, ask for geolocation. On success use those coords ("Your location");
 * on denial / unavailable / timeout, fall back to NYC and label it clearly.
 */
function initWeather() {
  if (!("geolocation" in navigator)) {
    fetchWeather(NYC.lat, NYC.lon, NYC.label);
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      fetchWeather(position.coords.latitude, position.coords.longitude, "Your location");
    },
    () => {
      fetchWeather(NYC.lat, NYC.lon, NYC.label);
    },
    { timeout: 10000, maximumAge: 600000 }
  );
}

unitToggleBtn.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  renderWeather();
});

/* ============================================================
 * Feature 3 — Task tracker with colorful progress bar
 * ============================================================ */

const STORAGE_KEY = "pd.tasks.v1";

/** Element references for the tasks card. */
const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const taskListEl = document.getElementById("task-list");
const progressEl = document.querySelector(".progress");
const progressFillEl = document.getElementById("progress-fill");
const progressLabelEl = document.getElementById("progress-label");

// In-memory task list; the single source of truth, mirrored to localStorage.
let tasks = [];
// Small counter so rapid adds within the same millisecond get unique ids.
let idCounter = 0;

/** Create a unique id for a new task. */
function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  idCounter += 1;
  return `${Date.now()}-${idCounter}`;
}

/** Load tasks from localStorage, guarding against malformed / missing data. */
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Keep only well-formed entries.
    return parsed
      .filter((t) => t && typeof t === "object" && typeof t.text === "string")
      .map((t) => ({
        id: typeof t.id === "string" || typeof t.id === "number" ? String(t.id) : makeId(),
        text: t.text,
        done: t.done === true,
      }));
  } catch (err) {
    return [];
  }
}

/** Persist the current task list to localStorage (guarded). */
function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (err) {
    // Storage may be unavailable (private mode / quota); keep working in-memory.
  }
}

/** Add a task from trimmed text; ignores empty input. */
function addTask(text) {
  const trimmed = text.trim();
  if (trimmed === "") return;
  tasks.push({ id: makeId(), text: trimmed, done: false });
  saveTasks();
  renderTasks();
}

/** Toggle the done state of a task by id. */
function toggleTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  task.done = !task.done;
  saveTasks();
  renderTasks();
}

/** Delete a task by id. */
function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  saveTasks();
  renderTasks();
}

/** Choose the progress color state keyed off completion percent. */
function progressState(total, percent) {
  if (total === 0) return "empty";
  if (percent >= 100) return "complete";
  if (percent >= 67) return "high";
  if (percent >= 34) return "mid";
  return "low";
}

/** Recompute and render the progress bar width, color, and label. */
function renderProgress() {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.done).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  progressFillEl.style.width = `${percent}%`;
  progressFillEl.dataset.state = progressState(total, percent);
  progressEl.setAttribute("aria-valuenow", String(percent));

  if (total === 0) {
    progressLabelEl.textContent = "No tasks yet";
  } else {
    progressLabelEl.textContent = `${completed} of ${total} done \u00B7 ${percent}%`;
  }
}

/** Rebuild the task list DOM from the in-memory tasks, then update progress. */
function renderTasks() {
  taskListEl.textContent = "";

  for (const task of tasks) {
    const li = document.createElement("li");
    li.className = task.done ? "task task--done" : "task";
    li.dataset.id = task.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task__checkbox";
    checkbox.checked = task.done;
    checkbox.dataset.action = "toggle";
    checkbox.setAttribute("aria-label", `Mark "${task.text}" as done`);

    const text = document.createElement("span");
    text.className = "task__text";
    text.textContent = task.text; // textContent avoids any injection from user input

    const del = document.createElement("button");
    del.type = "button";
    del.className = "task__delete";
    del.dataset.action = "delete";
    del.textContent = "\u00D7";
    del.setAttribute("aria-label", `Delete "${task.text}"`);

    li.append(checkbox, text, del);
    taskListEl.append(li);
  }

  renderProgress();
}

// Form submit adds a task.
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addTask(taskInput.value);
  taskInput.value = "";
  taskInput.focus();
});

// Event delegation for toggle (checkbox) and delete (button) actions.
taskListEl.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const action = target.dataset.action;
  if (!action) return;

  const li = target.closest(".task");
  if (!li) return;
  const id = li.dataset.id;

  if (action === "toggle") {
    toggleTask(id);
  } else if (action === "delete") {
    deleteTask(id);
  }
});

/* ============================================================
 * Feature 4 — Pomodoro timer (+ break-time cat fact)
 * ============================================================ */

const POMODORO_KEY = "pd.pomodoro.v1";
const POMO_DEFAULTS = { workMin: 25, shortMin: 5, longMin: 15 };
const SESSIONS_PER_LONG = 4;
const POMO_MIN = 1;
const POMO_MAX = 180;

/** Element references for the Pomodoro card. */
const pomoTimeEl = document.getElementById("pomo-time");
const pomoPhaseEl = document.getElementById("pomo-phase");
const pomoSessionEl = document.getElementById("pomo-session");
const pomoStartBtn = document.getElementById("pomo-start");
const pomoPauseBtn = document.getElementById("pomo-pause");
const pomoResetBtn = document.getElementById("pomo-reset");
const pomoSkipBtn = document.getElementById("pomo-skip");
const pomoWorkInput = document.getElementById("pomo-work");
const pomoShortInput = document.getElementById("pomo-short");
const pomoLongInput = document.getElementById("pomo-long");
const pomoToastEl = document.getElementById("pomo-toast");
const catFactEl = document.getElementById("cat-fact");
const catFactTextEl = document.getElementById("cat-fact-text");
const catFactStatusEl = document.getElementById("cat-fact-status");

// Pomodoro state. remainingMs is the source of truth while idle/paused; while
// running the countdown is derived from targetEndTime so a throttled background
// tab can't drift. A single intervalId drives re-render and is always cleared
// and nulled before any new interval, and on pause/reset.
let pomoSettings = { ...POMO_DEFAULTS };
let phase = "work"; // "work" | "short" | "long"
let workCount = 0; // completed work sessions since the last long break
let remainingMs = POMO_DEFAULTS.workMin * 60 * 1000;
let targetEndTime = null;
let isRunning = false;
let intervalId = null;
let notifyPermissionRequested = false;
let audioCtx = null;
let toastTimeoutId = null;

/** Clamp a value to an integer within [POMO_MIN, POMO_MAX]; null if invalid. */
function clampMinutes(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return null;
  return Math.min(POMO_MAX, Math.max(POMO_MIN, n));
}

/**
 * Load Pomodoro settings from localStorage, guarding each field and falling
 * back to the classic default per-field. Never reads or writes pd.tasks.v1.
 */
function loadPomoSettings() {
  const result = { ...POMO_DEFAULTS };
  try {
    const raw = localStorage.getItem(POMODORO_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return result;
    const work = clampMinutes(parsed.workMin);
    const short = clampMinutes(parsed.shortMin);
    const long = clampMinutes(parsed.longMin);
    if (work !== null) result.workMin = work;
    if (short !== null) result.shortMin = short;
    if (long !== null) result.longMin = long;
  } catch (err) {
    // Malformed/unavailable storage: keep defaults.
  }
  return result;
}

/** Persist the current Pomodoro settings (guarded; degrades to in-memory). */
function savePomoSettings() {
  try {
    localStorage.setItem(POMODORO_KEY, JSON.stringify(pomoSettings));
  } catch (err) {
    // Storage may be unavailable (private mode / quota); keep working in-memory.
  }
}

/** Duration in ms for the given phase, from the current settings. */
function phaseDurationMs(phaseName) {
  if (phaseName === "short") return pomoSettings.shortMin * 60 * 1000;
  if (phaseName === "long") return pomoSettings.longMin * 60 * 1000;
  return pomoSettings.workMin * 60 * 1000;
}

/** Human label for a phase. */
function phaseLabel(phaseName) {
  if (phaseName === "short") return "Short Break";
  if (phaseName === "long") return "Long Break";
  return "Work";
}

/** Format milliseconds as MM:SS (negatives clamp to 0, zero-padded). */
function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Render the countdown, phase label, session counter, and button states. */
function renderPomo() {
  pomoTimeEl.textContent = formatTime(remainingMs);

  pomoPhaseEl.textContent = phaseLabel(phase);
  pomoPhaseEl.dataset.phase = phase;

  if (phase === "work") {
    pomoSessionEl.textContent = `Session ${workCount + 1} of ${SESSIONS_PER_LONG}`;
  } else {
    pomoSessionEl.textContent = `${phaseLabel(phase)} — next: work`;
  }

  pomoStartBtn.disabled = isRunning;
  pomoPauseBtn.disabled = !isRunning;
}

/** Timer tick: derive remaining time from the target end, or end the phase. */
function tick() {
  remainingMs = targetEndTime - Date.now();
  if (remainingMs > 0) {
    renderPomo();
  } else {
    remainingMs = 0;
    handlePhaseEnd();
  }
}

/** Start (or resume) the countdown; request notification permission on first start. */
function startTimer() {
  if (isRunning) return;
  requestNotifyPermissionOnce();
  isRunning = true;
  targetEndTime = Date.now() + remainingMs;
  if (intervalId !== null) clearInterval(intervalId);
  intervalId = setInterval(tick, 500);
  renderPomo();
}

/** Pause the countdown, preserving the remaining time; clears the interval. */
function pauseTimer() {
  if (!isRunning) return;
  remainingMs = Math.max(0, targetEndTime - Date.now());
  clearInterval(intervalId);
  intervalId = null;
  isRunning = false;
  targetEndTime = null;
  renderPomo();
}

/** Reset to a clean idle Work phase; clears the interval and hides break UI. */
function resetTimer() {
  clearInterval(intervalId);
  intervalId = null;
  isRunning = false;
  targetEndTime = null;
  phase = "work";
  workCount = 0;
  remainingMs = phaseDurationMs("work");
  hideCatFact();
  hideToast();
  renderPomo();
}

/**
 * Advance to the next phase (shared by natural end and Skip). Work -> long
 * break after SESSIONS_PER_LONG completed work sessions, otherwise short break;
 * any break -> work. Keeps the countdown running if it was already running.
 */
function advancePhase() {
  if (phase === "work") {
    workCount += 1;
    if (workCount >= SESSIONS_PER_LONG) {
      phase = "long";
      workCount = 0;
    } else {
      phase = "short";
    }
  } else {
    phase = "work";
  }
  remainingMs = phaseDurationMs(phase);
  targetEndTime = isRunning ? Date.now() + remainingMs : null;
}

/**
 * Natural phase end: notify + beep describing what ended / what's next, fetch a
 * cat fact on work->break only, then advance. The timer auto-continues into the
 * next phase using the single interval.
 */
function handlePhaseEnd() {
  const endedPhase = phase;

  // Determine what the next phase will be for the notification message.
  let nextPhase;
  if (endedPhase === "work") {
    nextPhase = workCount + 1 >= SESSIONS_PER_LONG ? "long" : "short";
  } else {
    nextPhase = "work";
  }

  notifyPhase(endedPhase, nextPhase);

  if (endedPhase === "work") {
    fetchCatFact();
  } else {
    hideCatFact();
  }

  advancePhase();
  renderPomo();
}

/**
 * Skip to the next phase immediately: a jump, not a completed session, so it
 * fires no notification/beep and fetches no cat fact. Preserves the single
 * interval (restarts it only if the timer was running).
 */
function skipPhase() {
  const wasWork = phase === "work";
  advancePhase();
  // Skipping out of a break clears the treat; skipping work shows no new fact.
  if (!wasWork) hideCatFact();
  if (isRunning) {
    if (intervalId !== null) clearInterval(intervalId);
    targetEndTime = Date.now() + remainingMs;
    intervalId = setInterval(tick, 500);
  }
  renderPomo();
}

/* ---------- Notifications + fallback chain (never throws) ---------- */

/** Request notification permission once, on the first Start only. */
function requestNotifyPermissionOnce() {
  if (notifyPermissionRequested) return;
  notifyPermissionRequested = true;
  try {
    if ("Notification" in window && Notification.permission === "default") {
      const maybePromise = Notification.requestPermission();
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {});
      }
    }
  } catch (err) {
    // Permission request can throw in some environments; ignore it.
  }
}

/** True only when a desktop notification can actually be shown. file:// is excluded. */
function canUseNotifications() {
  return (
    "Notification" in window &&
    Notification.permission === "granted" &&
    location.protocol !== "file:"
  );
}

/** Build the message describing what ended and what comes next. */
function phaseEndMessage(endedPhase, nextPhase) {
  if (endedPhase === "work") {
    return nextPhase === "long"
      ? "Work session complete — time for a long break!"
      : "Work session complete — time for a short break!";
  }
  return "Break over — time to get back to work!";
}

/** Notify at a natural phase end; falls back to toast + beep, never throws. */
function notifyPhase(endedPhase, nextPhase) {
  const message = phaseEndMessage(endedPhase, nextPhase);
  if (canUseNotifications()) {
    try {
      new Notification("Pomodoro", { body: message });
      return;
    } catch (err) {
      // A blocked/failed notification must never break the timer.
    }
  }
  fallbackNotify(message);
}

/** In-page toast + audible beep fallback when notifications aren't usable. */
function fallbackNotify(message) {
  showToast(message);
  playBeep();
}

/** Show the toast banner with a message; auto-hides without stacking timers. */
function showToast(message) {
  pomoToastEl.textContent = message;
  pomoToastEl.hidden = false;
  if (toastTimeoutId !== null) clearTimeout(toastTimeoutId);
  toastTimeoutId = setTimeout(() => {
    hideToast();
  }, 6000);
}

/** Hide the toast banner and clear any pending auto-hide timer. */
function hideToast() {
  if (toastTimeoutId !== null) {
    clearTimeout(toastTimeoutId);
    toastTimeoutId = null;
  }
  pomoToastEl.hidden = true;
  pomoToastEl.textContent = "";
}

/** Play a short beep via the Web Audio API (lazy context, fully guarded). */
function playBeep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (audioCtx === null) audioCtx = new Ctx();
    if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
      audioCtx.resume().catch(() => {});
    }
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.22);
  } catch (err) {
    // Web Audio may be unavailable or blocked; stay silent.
  }
}

/* ---------- Break-time cat fact (keyless fetch + local fallback) ---------- */

/** Built-in cat facts (>=10) used when the network fetch fails. */
const CAT_FACTS = [
  "Cats sleep for around 13 to 16 hours a day.",
  "A group of cats is called a clowder.",
  "Cats have five toes on their front paws but only four on the back.",
  "A cat's purr vibrates at a frequency that may help heal bones.",
  "Cats can rotate their ears 180 degrees.",
  "A cat can jump up to six times its own length.",
  "Cats have a specialized collarbone that lets them almost always land on their feet.",
  "The oldest known pet cat existed around 9,500 years ago.",
  "A house cat can run at speeds of about 30 miles per hour.",
  "Cats use their whiskers to gauge whether they can fit through a space.",
  "A cat has 32 muscles in each ear.",
  "Cats can make over 100 different vocal sounds.",
];

const CAT_FACT_API = "https://catfact.ninja/fact";

/** Show the cat-fact panel in its loading state. */
function showCatFactLoading() {
  catFactEl.hidden = false;
  catFactTextEl.textContent = "";
  catFactStatusEl.textContent = "Fetching a cat fact\u2026";
  catFactStatusEl.classList.remove("status--error");
}

/** Render a cat fact; note offline fallbacks gently. */
function renderCatFact(text, isFallback) {
  catFactEl.hidden = false;
  catFactTextEl.textContent = text;
  catFactStatusEl.textContent = isFallback ? "Showing an offline cat fact" : "";
  catFactStatusEl.classList.remove("status--error");
}

/** A random fact from the built-in list (only intentional Math.random use). */
function localCatFact() {
  const index = Math.floor(Math.random() * CAT_FACTS.length);
  return CAT_FACTS[index];
}

/** Hide the cat-fact panel (on reset and when a break ends / work begins). */
function hideCatFact() {
  catFactEl.hidden = true;
  catFactTextEl.textContent = "";
  catFactStatusEl.textContent = "";
}

/** Fetch one random cat fact; fall back to a local fact on any failure. */
async function fetchCatFact() {
  showCatFactLoading();
  try {
    const res = await fetch(CAT_FACT_API);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== "object" || typeof data.fact !== "string") {
      throw new Error("Unexpected response");
    }
    renderCatFact(data.fact, false);
  } catch (err) {
    renderCatFact(localCatFact(), true);
  }
}

/* ---------- Settings input wiring ---------- */

/** Set the three number inputs from the current settings. */
function syncPomoInputs() {
  pomoWorkInput.value = String(pomoSettings.workMin);
  pomoShortInput.value = String(pomoSettings.shortMin);
  pomoLongInput.value = String(pomoSettings.longMin);
}

/**
 * Handle a settings input change: clamp to a valid integer, persist, and if the
 * timer is idle, update the countdown for the current phase. Returns after
 * reverting the input to the clamped (or previous) value.
 */
function handleSettingChange(inputEl, key) {
  const clamped = clampMinutes(inputEl.value);
  if (clamped === null) {
    // Blank/invalid: revert the input to the stored value.
    inputEl.value = String(pomoSettings[key]);
    return;
  }
  pomoSettings[key] = clamped;
  inputEl.value = String(clamped);
  savePomoSettings();
  if (!isRunning) {
    remainingMs = phaseDurationMs(phase);
    renderPomo();
  }
}

pomoStartBtn.addEventListener("click", startTimer);
pomoPauseBtn.addEventListener("click", pauseTimer);
pomoResetBtn.addEventListener("click", resetTimer);
pomoSkipBtn.addEventListener("click", skipPhase);

pomoWorkInput.addEventListener("change", () => handleSettingChange(pomoWorkInput, "workMin"));
pomoShortInput.addEventListener("change", () => handleSettingChange(pomoShortInput, "shortMin"));
pomoLongInput.addEventListener("change", () => handleSettingChange(pomoLongInput, "longMin"));

/** Initialize the Pomodoro card into a clean idle Work state. */
function initPomodoro() {
  pomoSettings = loadPomoSettings();
  syncPomoInputs();
  phase = "work";
  workCount = 0;
  remainingMs = phaseDurationMs("work");
  hideCatFact();
  hideToast();
  renderPomo();
}

/* ============================================================
 * Startup
 * ============================================================ */

renderQuoteOfTheDay();
tasks = loadTasks();
renderTasks();
initWeather();
initPomodoro();
