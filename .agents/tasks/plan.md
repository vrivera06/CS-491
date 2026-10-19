# Implementation Plan — Activity Suggester Web App

## Context & key design decisions (grounded in exploration)

- **Workspace**: `/Users/victorrivera/Desktop/kiro` is empty. Greenfield. All paths below are relative to this root unless absolute.
- **Tech stack**: Plain static site — `index.html`, `styles.css`, `app.js` using the browser `fetch` API. No framework/build step, per the user's stated preference. Decision rationale: the task is small and the user explicitly prefers "runnable by just opening the file or serving the folder"; a framework would add toolchain cost with no benefit.
- **CRITICAL CORS finding (verified against the live API)**: `https://bored-api.appbrewery.com` returns **no `Access-Control-Allow-Origin` header** on GET or on the OPTIONS preflight (confirmed via `curl -D -`). A browser `fetch` from `http://localhost:8000` (a different origin) will therefore be **blocked** — the browser refuses to expose the response to JS. This means a static-only site served on a different origin cannot read the API directly.
  - **Decision**: Ship a **tiny zero-dependency Node proxy** (`server.js`, using Node 22's built-in `fetch` and `http` — Node v22.13.1 confirmed installed) as the reliable, documented run path. The proxy serves the static files AND forwards `/api/random` and `/api/filter` to the Bored API, so the browser only ever talks to its own origin (no CORS involved). `app.js` calls **relative** paths (`/api/random`, `/api/filter?...`) so it works unmodified behind the proxy.
  - The README also documents the pure-static path (`python3 -m http.server 8000`) and states plainly that direct API calls are CORS-blocked from that origin, which is why the proxy is the recommended run method. Keep `app.js`'s API base in one constant so the limitation is easy to reason about.
- **API contract (verified)**: `GET /random` → one activity object. `GET /filter?type=&participants=&kidFriendly=` → array of activity objects, OR `{"error":"Activities not found for the given filter."}` when nothing matches (confirmed with `participants=99`). Activity fields: `activity, type, participants, price, accessibility, duration, kidFriendly, link, availability, key`.
- **Price label mapping (exact, per spec)**: `price === 0` → "Free"; `0 < price <= 0.3` → "Low cost"; `0.3 < price <= 0.6` → "Moderate"; `price > 0.6` → "Pricey".
- **Known activity types** for the dropdown: education, recreational, social, diy, charity, cooking, relaxation, music, busywork (plus an "Any" option).

## File structure

```
/Users/victorrivera/Desktop/kiro/
├── index.html      # semantic markup: filters form + result card + status region
├── styles.css      # responsive, accessible styling
├── app.js          # fetch logic, filter query building, rendering, states
├── server.js       # zero-dependency Node static server + /api proxy to Bored API
└── README.md       # run instructions (proxy + static), CORS note, verification
```

## Plan items

- [ ] 1. Create `index.html` with semantic, accessible structure.
      A `<main>` containing: an `<h1>`; a `<form>` of filters with `<label>`s tied to inputs via `for`/`id` — a `type` `<select>` (option "Any" with empty value, plus the 9 known types), a `participants` `<input type="number" min="1">`, and a `kid-friendly only` `<input type="checkbox">`; a primary `<button type="submit">Suggest an activity</button>`; a `Suggest another` button (`type="button"`, initially disabled/hidden until a suggestion exists); a result `<section>` with the card markup; and a status region with `aria-live="polite"` and `role="status"` for loading/error/empty announcements. Link `styles.css` in `<head>` and `app.js` with `defer`. Include `<meta name="viewport">`.
      Files: `index.html`
      Verify: `node -e "require('fs').readFileSync('index.html','utf8')"` runs clean, then open in browser via step 5's server and confirm the form, button, and empty card scaffold render with no console errors.

- [ ] 2. Create `styles.css` — clean, modern, responsive, accessible.
      Mobile-first layout that reflows for desktop (e.g., filters row wraps via flexbox/grid). Visible keyboard `:focus-visible` outlines on all interactive controls, color choices meeting WCAG AA contrast (document the intent), a styled result card, a loading indicator style, and an error/empty message style. No fixed pixel widths that break on small screens.
      Files: `styles.css`
      Verify: load the page via step 5's server at a mobile width (~375px) and desktop width (~1200px); confirm layout reflows without horizontal scroll and focus outlines are visible when tabbing. (Visual check in browser.)

- [ ] 3. Create `app.js` with all fetch/query/render/state logic.
      Implement: (a) a single `API_BASE` constant pointing at relative `/api`; (b) `priceLabel(price)` using the exact mapping above; (c) `buildFilterQuery({type, participants, kidFriendly})` that only appends params that are set, returning the querystring; (d) `anyFilterSet(...)` helper; (e) `suggest()` that shows the loading state, then — when no filter is set calls `GET /api/random`, else calls `GET /api/filter?<query>` — awaits the JSON, and: for `/filter`, if the body is an `{error}` object or an empty array shows the friendly empty message, otherwise picks one random element to render; for `/random` renders the single object; (f) `renderCard(activity)` populating activity text, type, participants, `priceLabel(price)`, duration, accessibility, a kid-friendly indicator, and a conditional "Learn more" `<a target="_blank" rel="noopener noreferrer">` only when `link` is non-empty; (g) wiring: form submit → `suggest()` (store the last-used filters), "Suggest another" → re-run `suggest()` with the same stored filters; (h) `try/catch` around fetch for network errors, a loading state that disables the buttons while in flight, and all status messages written into the `aria-live` region. Treat API JSON as untrusted — guard every field access.
      Files: `app.js`
      Verify: with step 5's server running, click "Suggest an activity" (no filters) and confirm a card appears; set type=music and submit, confirm a music activity renders; set participants=99 and submit, confirm the friendly empty message appears (API returns the error object); click "Suggest another" and confirm a re-roll with the same filters. No uncaught console errors.

- [ ] 4. Create `server.js` — zero-dependency Node static server + API proxy.
      Use only built-in `http`, `fs`, `path`, and Node 22's global `fetch`. Serve `index.html`/`styles.css`/`app.js` with correct `Content-Type`s from the project dir. Route `GET /api/random` → fetch `https://bored-api.appbrewery.com/random`; route `GET /api/filter` → fetch `https://bored-api.appbrewery.com/filter` with the incoming querystring forwarded verbatim. Pass through the upstream JSON body and status; on upstream/network failure return a JSON `{error}` with a 5xx status so the client's error path triggers. Listen on port 8000 (configurable via `process.env.PORT`). Validate/whitelist the proxied path to only `/api/random` and `/api/filter` so it can't be used as an open proxy.
      Files: `server.js`
      Verify: `node server.js &` then `curl -s http://localhost:8000/api/random` returns one activity JSON object; `curl -s "http://localhost:8000/api/filter?participants=99"` returns the `{"error":...}` object; `curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/` returns `200`. Kill the server after.

- [ ] 5. End-to-end verification in a browser context.
      Run `node server.js`, open `http://localhost:8000` in a browser, and exercise: random suggestion, filtered suggestion (type + participants + kid-friendly), no-match empty state (participants=99), "Suggest another" re-roll, and the "Learn more" link appearing only when `link` is non-empty. Confirm no CORS errors in the console (the proxy makes all calls same-origin). Also confirm `python3 -m http.server 8000` serves the files, and note that in that pure-static mode direct `bored-api.appbrewery.com` calls would be CORS-blocked — which is exactly why `app.js` targets the relative `/api` proxy path.
      Files: none (verification only)
      Verify: all five interactions above succeed in the browser with no console errors when served via `node server.js`.

- [ ] 6. Write `README.md`.
      Document: what the app does; the file layout; **recommended run** = `node server.js` then open `http://localhost:8000` (explain the proxy exists because the Bored API sends no `Access-Control-Allow-Origin` header, verified during implementation, so direct browser calls are CORS-blocked); the alternate `python3 -m http.server 8000` static-serve command with the explicit CORS limitation note; the feature list; and the exact price-label mapping. Include the verification steps from items 4 and 5.
      Files: `README.md`
      Verify: `node -e "process.stdout.write(require('fs').readFileSync('README.md','utf8').slice(0,1))"` succeeds and the documented `node server.js` command matches `server.js`'s actual port/behavior.

## Accessibility checklist (apply throughout)
- Semantic landmarks (`main`, `form`, `section`), every input has an associated `<label>`.
- All controls keyboard operable; visible `:focus-visible` indicators.
- Result/status in an `aria-live="polite"` region so new suggestions and errors are announced.
- "Learn more" link uses `rel="noopener noreferrer"` and `target="_blank"`.
- Color contrast targets WCAG AA (full WCAG validation requires manual assistive-tech testing).

## States to implement (item 3)
- **Loading**: buttons disabled, status region announces "Finding an activity…".
- **Empty/no-match**: friendly message when the API returns `{error}` or an empty array.
- **Network error**: `try/catch` shows a friendly "Something went wrong" message.
- **Success**: card rendered; "Suggest another" enabled.
