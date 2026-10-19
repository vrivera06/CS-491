# Productivity Dashboard

A small, standalone static web app (plain HTML/CSS/JS, no build step) that gives you a daily motivation quote, the current weather, and a simple task tracker with a colorful progress bar — all in one clean, responsive layout.

## How to run

Just open `index.html` in a browser:

```bash
open index.html
```

Or serve it over a local static server (recommended so the browser's geolocation prompt behaves consistently):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

No npm, no bundler, no API key — nothing to install.

## Features

1. **Daily motivation quote** — a built-in collection of 20+ quotes. One quote is chosen deterministically from the date (day of year), so it stays the same all day and rotates the next day. Fully offline.
2. **Current weather** — fetched from [Open-Meteo](https://open-meteo.com) (no API key). On load the app requests your location; if you allow it, you get weather for your coordinates. If you deny or it's unavailable, it falls back to **New York City** and labels it clearly. Temperature shows in both °C and °F with a toggle.
3. **Task tracker** — add, complete, and delete tasks. Tasks persist across reloads via `localStorage`. A colorful progress bar shows overall completion and changes color as you progress (red → orange → green), updating instantly on every change.
4. **Pomodoro timer** — classic work/short-break/long-break cycle with user-adjustable durations (defaults 25 / 5 / 15 minutes); a long break follows every 4 completed work sessions. Start, Pause, Reset, and Skip controls, a large MM:SS countdown, the current phase label, and a "Session N of 4" counter. Durations persist in `localStorage` under their own key. On each phase end it fires a **desktop notification** via the Notification API (permission is requested on your first Start, not on page load). If notifications are blocked or unavailable — including when you open the file directly over `file://` — it gracefully falls back to an in-page banner plus an audible beep (Web Audio API, no external file), and a blocked notification never breaks the timer.
5. **Break-time cat fact** — when a work session ends and a break begins, a random cat fact appears near the timer as a fun break treat. Facts come from the keyless [catfact.ninja](https://catfact.ninja) API, with a built-in offline fallback list if the fetch fails. The fetch happens only at the work → break transition.

## Notes

- Weather and cat facts are the only features that need the network. The quote, task tracker, and Pomodoro timer work fully offline (quotes are built in, tasks and Pomodoro settings live in `localStorage`, and cat facts fall back to a built-in list).
- Weather uses Open-Meteo (no API key) with New York City as the geolocation fallback.
- Desktop notifications require a one-time permission grant (requested on your first Start) and work best when the app is served over `http://localhost` or HTTPS. Over `file://`, or if you deny/ignore the prompt, the timer uses the in-page banner + beep fallback instead.
- Cat facts use [catfact.ninja](https://catfact.ninja) (keyless); if that request fails, a random fact from a built-in list is shown.

## Files

- `index.html` — markup for the four cards (quote, weather, tasks, Pomodoro timer)
- `styles.css` — gradient background, rounded cards, responsive grid, progress-bar colors
- `app.js` — quote-of-the-day, Open-Meteo fetch, the task tracker, and the Pomodoro timer + break-time cat fact
