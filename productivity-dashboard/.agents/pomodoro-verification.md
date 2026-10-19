# Pomodoro + Cat Fact — Verification

First iteration (no `pomodoro-review.json` present). Features implemented from `pomodoro-plan.md`.

## Automated checks run

- `node --check app.js` → exit 0, no syntax errors (node v22.13.1).
- Served the folder with `python3 -m http.server` and fetched each asset:
  - `index.html` → `200 text/html`
  - `app.js` → `200 text/javascript`
  - `styles.css` → `200 text/css`
  - Server was short-lived and stopped; no background server left running.
- Element-id cross-check: all 29 `getElementById("…")` ids in `app.js` exist in `index.html` (0 missing).
- `CAT_FACTS` array has 13 entries (requirement: ≥10).
- `CAT_FACT_API` = `https://catfact.ninja/fact` parses as a valid URL; live `curl` returned `{"fact":"…","length":N}` (shape the code guards field-by-field).
- localStorage writes in `app.js`: exactly two `setItem` calls — `STORAGE_KEY` (`pd.tasks.v1`, tasks) and `POMODORO_KEY` (`pd.pomodoro.v1`, pomodoro). No key collision; the Pomodoro code never reads or writes the tasks key.

## Logic verification (reasoned + simulated)

- **Single-interval invariant.** `startTimer` returns early when already running and clears any existing interval before creating a new one, so repeated Start clicks cannot double-run. `pauseTimer`/`resetTimer` both `clearInterval` and set `intervalId = null`. `skipPhase` only clears+restarts the interval when the timer was running. No path creates a second concurrent interval.
- **Countdown accuracy.** Timestamp-based: `targetEndTime = Date.now() + remainingMs` on start; each `tick()` derives `remainingMs = targetEndTime - Date.now()`. The 500 ms interval only drives re-render, so a throttled background tab cannot accumulate drift or double-count.
- **Pause/resume.** Pause stores `remainingMs = max(0, targetEndTime - Date.now())` and nulls the target; resume recomputes the target from the stored remaining — it continues from where it stopped, it does not reset.
- **Reset.** Clears the interval, returns to `phase = "work"`, `workCount = 0`, `remainingMs = work duration`, and hides the cat-fact + toast. Session counter returns to "Session 1 of 4".
- **Phase state machine (simulated).** Skipping/ending repeatedly yields: work → short → work → short → work → short → work → **long** → work → short … The long break fires only after the 4th completed work session and `workCount` resets to 0. "Session N of 4" uses `workCount + 1` during work.
- **Notification gating.** Permission is requested only inside `requestNotifyPermissionOnce()`, called from `startTimer()` on the first Start (guarded by `notifyPermissionRequested`) — never on page load. `canUseNotifications()` requires `"Notification" in window`, `permission === "granted"`, and `protocol !== "file:"`, so `file://` and denied/unavailable permission both route to the fallback.
- **Fallback never throws.** `notifyPhase` wraps `new Notification(...)` in try/catch and falls back to `fallbackNotify` (in-page toast + Web Audio beep). `playBeep` is fully try/catch-guarded with a lazily-created `AudioContext`, returning silently if unavailable. A blocked notification cannot break the timer.
- **Cat fact fetch timing.** `fetchCatFact()` is called from `handlePhaseEnd()` only when `endedPhase === "work"` (the work→break transition) — exactly once per transition, never on ticks, never during work, never on break→work. Skip fires no fetch. On fetch failure it renders a random local fact with an "offline" note; loading/error states are handled.
- **Existing cards untouched.** The three existing cards' markup, styles, and JS (Features 1–3) are unchanged. The Pomodoro card is appended as the last `.grid` child, so the weather+tasks two-column reflow at ≥720px is unaffected. New CSS reuses the existing `:root` tokens and `.btn` base (new `.btn--pomo` modifier mirrors `.btn--toggle`).

## Manual browser checks still recommended (cannot be driven headlessly here)

- Confirm no console errors on load over both `file://` and `http://localhost`.
- Visually confirm the four cards render and reflow cleanly at ~375px and ~1200px.
- Grant notifications over localhost and confirm a desktop notification fires at a natural phase end; block/`file://` and confirm the toast + beep fallback fires without throwing.
