# Activity Suggester

A small static web app that suggests activities to beat boredom, powered by the [Bored API](https://bored-api.appbrewery.com).

## How to run

**Recommended — with the proxy server** (avoids CORS issues):

```bash
node server.js
# then open http://localhost:8000
```

The Bored API does not send an `Access-Control-Allow-Origin` header, so a browser
cannot call it directly from a different origin. `server.js` is a tiny
zero-dependency Node proxy that serves the static files and forwards `/api/*`
requests to the Bored API, keeping all calls same-origin.

**Static only** (API calls will be CORS-blocked):

```bash
python3 -m http.server 8000
```

## Files

- `index.html` — markup (filters form + result card + status region)
- `styles.css` — responsive, accessible styling
- `app.js` — fetch logic, filtering, rendering
- `server.js` — zero-dependency Node static server + API proxy
- `plan.md` — the implementation plan this app was built from

## Price labels

| Raw price | Label |
|---|---|
| `0` | Free |
| `0 < p ≤ 0.3` | Low cost |
| `0.3 < p ≤ 0.6` | Moderate |
| `p > 0.6` | Pricey |
