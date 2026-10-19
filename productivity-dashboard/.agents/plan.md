# Implementation Plan — Personal Productivity Dashboard

A standalone STATIC web app (plain HTML/CSS/JS, no build step, no npm/React/bundler) that works by opening `index.html` in a browser. Three features: daily motivation quote, current weather (Open-Meteo), and a localStorage task tracker with a colorful progress bar.

## Context & key design decisions (grounded in exploration)

- **Target folder**: `/Users/victorrivera/Desktop/kiro/productivity-dashboard/` — did not exist; created along with `.agents/` for this plan. Greenfield within that folder.
- **Reference app read**: `/Users/victorrivera/Desktop/kiro/activity-suggester/` (`app.js`, `index.html`, `styles.css`, `README.md`). Conventions to mirror:
  - `app.js` starts with `"use strict";` then a top block comment describing the file.
  - Element references grabbed up front via `document.getElementById(...)` into `const`s.
  - Small, single-purpose named functions with JSDoc-style `/** ... */` comments; UI-state helpers like `setStatus(message, isError)` / `setLoading(isLoading)`.
  - `<script src="app.js" defer>` and `<link rel="stylesheet" href="styles.css">` in `<head>`; `<meta name="viewport">` present.
  - Semantic HTML (`<main class="container">`, `<header class="hero">`, sections), `aria-live` status region, `.sr-only` utility, `:focus-visible` outlines, BEM-ish class names (`card`, `card__meta`), CSS custom properties in `:root`, mobile-first with `@media (min-width: …)`.
  - External/untrusted data (API JSON) is guarded field-by-field before rendering.
  - No framework/build; the reference needed a Node proxy only for CORS. **This app does NOT need a proxy or `server.js`**: Open-Meteo sends permissive CORS headers and needs no key, and quotes are built-in. So it is purely static and opening `index.html` directly works.
- **Open-Meteo contract (verified live with `curl`)**: `GET https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&current_weather=true` returns JSON with `current_weather: { temperature, windspeed, winddirection, is_day, weathercode, time }` and `current_weather_units`. Default `temperature` unit is **°C**. No API key required; CORS is open (so the browser can call it directly from a `file://` or `http://localhost` origin).
  - **Decision — C/F handling**: fetch in Celsius (default) and compute Fahrenheit client-side with `F = C * 9/5 + 32`. Rationale: one request, instant toggle, no extra network round-trip. Show both values with units; a C/F toggle switches the primary display. (Confirmed `temperature_unit=fahrenheit` also works, but client-side conversion is simpler and avoids a second fetch.)
  - **Decision — geolocation**: on load call `navigator.geolocation.getCurrentPosition`. On success use those coords and label the location "Your location". On denial/unavailable/timeout, fall back to **New York City (lat 40.7128, lon -74.0060)** and label it clearly as the fallback (e.g. "New York City (default)"). Use a `getCurrentPosition` timeout so a hung permission prompt still resolves to the fallback.
- **Decision — quote of the day (deterministic, offline)**: ship a built-in array of ≥20 `{ text, author }` objects in `app.js`. Pick the index with `dayOfYear(today) % QUOTES.length` so the same quote shows all day and rotates the next day — never random per reload. `dayOfYear` = floor difference between today and Jan 1 of the same year in days. Rationale: deterministic, fully offline, matches the "same quote all day" requirement exactly.
- **Decision — task model + persistence**: tasks are `{ id, text, done }`. `id` from `Date.now()` + a small counter (or `crypto.randomUUID()` when available) to avoid collisions on fast adds. Persist the whole array to `localStorage` under one key (`"pd.tasks.v1"`) on every mutation; load + parse (guarded in `try/catch`) on startup. Rationale: single source of truth, trivial to re-render, survives reloads.
- **Decision — progress bar color logic**: percent = `total === 0 ? 0 : round(completed/total*100)`. Color interpolates with completion. Implementation: set bar width to `percent%` with a CSS `transition` on `width` and `background-color` for smooth animation; choose color by thresholds — `< 34%` red/`#e5484d`, `34–66%` orange/`#f5a524`, `67–99%` yellow-green/`#9bbf2e`, `100%` green/`#2fb344` (applied via a data-attribute or class so CSS owns the exact colors). Rationale: thresholded classes keep color decisions in CSS, keep JS simple, and satisfy the explicit "changes color as completion increases" requirement. Empty list shows 0% with a neutral/empty state.

## File structure

```
/Users/victorrivera/Desktop/kiro/productivity-dashboard/
├── index.html   # three section cards: quote, weather, tasks + status regions
├── styles.css   # gradient background, rounded cards, responsive grid, progress-bar colors
├── app.js       # "use strict"; quotes array + quote-of-day, Open-Meteo fetch, task model, progress bar
├── README.md    # what it does, how to run, the 3 features, Open-Meteo + NYC fallback note
└── .agents/plan.md  # this plan
```

## Plan items

- [ ] 1. Create `index.html` — semantic structure for the three section cards.
      A `<main class="container">` with an `<header class="hero">` (title + subtitle). Three `<section>` cards:
      (a) **Quote card**: a styled blockquote region with `#quote-text` and `#quote-author`.
      (b) **Weather card**: a `#weather-status` region (`role="status"` `aria-live="polite"`) for loading/error, a `#weather-location` label, a `#weather-icon` (emoji), `#weather-temp` (primary temperature), a secondary temp line, a condition label `#weather-condition`, and a C/F toggle button `#unit-toggle`.
      (c) **Tasks card**: a `<form id="task-form">` with a text `<input id="task-input">` + add `<button type="submit">`; a progress area with a labeled `.progress` track containing `#progress-fill` and a `#progress-label` (e.g. "2 of 5 done · 40%"); and a `<ul id="task-list">` (populated by JS). Each item (built in JS) has a checkbox, the task text, and a delete button.
      Link `styles.css` in `<head>` and `<script src="app.js" defer>`. Include `<meta name="viewport">` and `<meta name="description">`. Add an `.sr-only` heading per section for screen readers where helpful.
      Files: `/Users/victorrivera/Desktop/kiro/productivity-dashboard/index.html`
      Verify: open the file directly in a browser (`open index.html`) — the three cards render with the quote/weather/tasks scaffolding and no console errors. (`app.js` from later items fills content; after item 4 the page is fully live.)

- [ ] 2. Create `styles.css` — colorful, modern, responsive styling incl. progress-bar color classes.
      CSS custom properties in `:root` (surface, text, muted, border, radius, shadow, and the four progress colors). Gradient page background, rounded cards with shadow, generous spacing. Layout: single column on mobile, and a responsive grid for the cards on wider screens via `@media (min-width: …)` (e.g. weather + tasks side by side, quote full-width). Style the quote blockquote, the weather card (large temp, emoji), the task list rows (checkbox + text with strikethrough when done + delete button), and the progress bar: a rounded `.progress` track and a `#progress-fill` with `transition: width .4s ease, background-color .4s ease;`. Define the color states keyed off a class/attribute set by JS: low `#e5484d`, mid `#f5a524`, high `#9bbf2e`, complete `#2fb344`. Visible `:focus-visible` outlines on all controls; include the `.sr-only` utility. Avoid fixed widths that cause horizontal scroll on ~375px.
      Files: `/Users/victorrivera/Desktop/kiro/productivity-dashboard/styles.css`
      Verify: reload `index.html` in a browser at ~375px and ~1200px widths — cards reflow with no horizontal scroll, background gradient and rounded cards render, and tabbing shows focus outlines. (Visual check.)

- [ ] 3. Create `app.js` — quotes, quote-of-the-day, and the task tracker with progress bar.
      Start with `"use strict";` and a file block comment. Implement:
      (a) a `const QUOTES` array of **≥20** `{ text, author }` objects.
      (b) `dayOfYear(date)` and `quoteOfTheDay()` using `QUOTES[dayOfYear(new Date()) % QUOTES.length]`; render into `#quote-text`/`#quote-author` on load. Deterministic per day — no `Math.random`.
      (c) Task model: `loadTasks()`/`saveTasks()` against `localStorage` key `"pd.tasks.v1"` (guarded `try/catch` + array validation on load), `addTask(text)` (trim, ignore empty, assign id), `toggleTask(id)`, `deleteTask(id)`.
      (d) `renderTasks()` that rebuilds `#task-list` (checkbox reflecting `done`, text with done styling, delete button) and calls `renderProgress()`; use `textContent` (never `innerHTML`) for user text to avoid injection.
      (e) `renderProgress()` computing completed/total and percent, setting `#progress-fill` width to `percent%`, setting the color state class/attribute per the thresholds (low/mid/high/complete), and writing `#progress-label` (e.g. "2 of 5 done · 40%", and a sensible empty state at 0 tasks).
      (f) Wiring: form submit → `addTask` then re-render; list uses event delegation for checkbox toggle and delete. Progress updates immediately on add/toggle/delete (because each mutation saves + re-renders).
      Files: `/Users/victorrivera/Desktop/kiro/productivity-dashboard/app.js`
      Verify: open `index.html`; confirm (1) a quote shows and is identical on reload (same day); add 3 tasks, check 1 → bar grows and label reads "1 of 3 done · 33%" with the low/mid color; check all → bar is 100% and green; delete a task → bar updates instantly; reload the page → tasks persist. No console errors.

- [ ] 4. Add the Open-Meteo weather feature to `app.js`.
      Implement:
      (a) `WMO_MAP` / a `describeWeather(code)` helper returning `{ label, emoji }` for the WMO ranges: `0` clear ☀️; `1-3` partly cloudy ⛅; `45/48` fog 🌫️; `51-67` rain/drizzle 🌧️; `71-77` snow ❄️; `80-82` rain showers 🌦️; `95-99` thunderstorm ⛈️; else "Unknown".
      (b) `fetchWeather(lat, lon, label)` → `fetch("https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&current_weather=true")`, guard the JSON (`data.current_weather`), read `temperature` (°C) and `weathercode`; set a `setWeatherStatus`/loading state like the reference's `setStatus`, and a `try/catch` that shows a friendly error message in `#weather-status` on failure.
      (c) C/F: store the Celsius temp; `renderWeather()` shows the active unit as primary and the other as secondary with units clearly labeled; `#unit-toggle` flips the active unit; convert with `F = C * 9/5 + 32`.
      (d) Geolocation on load: `navigator.geolocation.getCurrentPosition(success, error, { timeout })`; success → `fetchWeather(coords, "Your location")`; error/unsupported → `fetchWeather(40.7128, -74.0060, "New York City (default)")`, labeling the fallback clearly in `#weather-location`.
      Files: `/Users/victorrivera/Desktop/kiro/productivity-dashboard/app.js`
      Verify: open `index.html`; when the browser prompts for location, (1) **Allow** → weather loads for your coords, location label says "Your location", temp + emoji + condition show, C/F toggle flips primary/secondary; (2) reload and **Block** → weather loads for "New York City (default)" with the fallback label. Simulate failure (e.g. offline) → a friendly error message appears in the weather card, no uncaught console errors.

- [ ] 5. Write `README.md`.
      Short. Cover: what the app does (daily quote + current weather + task tracker with colorful progress bar); how to run (just open `index.html`, or `python3 -m http.server 8000` then visit `http://localhost:8000`); the three features; and that weather uses **Open-Meteo (no API key)** with **New York City as the geolocation fallback**. Note that quotes are built-in so the quote and tasks work fully offline (only weather needs network).
      Files: `/Users/victorrivera/Desktop/kiro/productivity-dashboard/README.md`
      Verify: `node -e "process.stdout.write(require('fs').readFileSync('/Users/victorrivera/Desktop/kiro/productivity-dashboard/README.md','utf8').slice(0,1))"` succeeds; the documented run commands match the actual static file layout (no `server.js` referenced).

- [ ] 6. End-to-end verification in a browser.
      Serve with `python3 -m http.server 8000` from the project folder (and also confirm opening `index.html` via `file://` works). Exercise all three features together: deterministic quote (same on reload), weather allow + block paths and C/F toggle, and the full task lifecycle (add/complete/delete, persistence across reload, progress bar growing and changing color red→orange→green). Check mobile (~375px) and desktop (~1200px) widths reflow cleanly. Confirm no console errors in either serving mode.
      Files: none (verification only)
      Verify: all three features behave as above in the browser with no console errors, under both `file://` and `python3 -m http.server`.

## Notes / assumptions
- No build step, no `server.js`, no dependencies — Open-Meteo's open CORS and keyless API plus built-in quotes make a proxy unnecessary (unlike the activity-suggester reference, which needed one only for the CORS-blocked Bored API).
- Weather is the only feature needing network; quote and tasks work fully offline.
- WMO codes outside the listed ranges render a neutral "Unknown" condition rather than failing.
- Full WCAG validation requires manual assistive-tech testing; the plan targets AA contrast and keyboard operability but does not claim certified compliance.
