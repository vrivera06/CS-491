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

## Notes

- Weather is the only feature that needs the network. The quote and task tracker work fully offline because quotes are built in and tasks live in `localStorage`.
- Weather uses Open-Meteo (no API key) with New York City as the geolocation fallback.

## Files

- `index.html` — markup for the three cards (quote, weather, tasks)
- `styles.css` — gradient background, rounded cards, responsive grid, progress-bar colors
- `app.js` — quote-of-the-day, Open-Meteo fetch, and the task tracker
