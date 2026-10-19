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
 * Startup
 * ============================================================ */

renderQuoteOfTheDay();
tasks = loadTasks();
renderTasks();
initWeather();
