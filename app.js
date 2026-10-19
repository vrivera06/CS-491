"use strict";

/*
 * Activity Suggester — client logic.
 * Calls the local proxy at /api (see server.js), which forwards to the Bored API.
 * Using a relative base keeps all requests same-origin so the browser never
 * hits a CORS wall (the Bored API sends no Access-Control-Allow-Origin header).
 */

const API_BASE = "/api";

// --- Element references ---
const form = document.getElementById("filters");
const typeInput = document.getElementById("type");
const participantsInput = document.getElementById("participants");
const kidFriendlyInput = document.getElementById("kidFriendly");
const suggestBtn = document.getElementById("suggestBtn");
const againBtn = document.getElementById("againBtn");
const statusEl = document.getElementById("status");
const card = document.getElementById("card");
const cardActivity = document.getElementById("card-activity");
const cardType = document.getElementById("card-type");
const cardParticipants = document.getElementById("card-participants");
const cardPrice = document.getElementById("card-price");
const cardDuration = document.getElementById("card-duration");
const cardAccessibility = document.getElementById("card-accessibility");
const cardKid = document.getElementById("card-kid");
const cardLinkWrap = document.getElementById("card-link-wrap");
const cardLink = document.getElementById("card-link");

// Holds the filters used for the most recent suggestion, so "Suggest another"
// can re-roll with the same settings.
let lastFilters = null;

/**
 * Map a numeric price (0..1) to a human-friendly label.
 * price === 0 -> "Free"; 0 < p <= 0.3 -> "Low cost";
 * 0.3 < p <= 0.6 -> "Moderate"; p > 0.6 -> "Pricey".
 */
function priceLabel(price) {
  if (typeof price !== "number" || Number.isNaN(price)) return "Unknown";
  if (price === 0) return "Free";
  if (price <= 0.3) return "Low cost";
  if (price <= 0.6) return "Moderate";
  return "Pricey";
}

/** Read the current filter values from the form. */
function readFilters() {
  const rawParticipants = participantsInput.value.trim();
  const participants = rawParticipants === "" ? null : Number(rawParticipants);
  return {
    type: typeInput.value || "",
    participants:
      participants !== null && Number.isFinite(participants) && participants >= 1
        ? participants
        : null,
    kidFriendly: kidFriendlyInput.checked,
  };
}

/** True if any filter would alter the query. */
function anyFilterSet({ type, participants, kidFriendly }) {
  return Boolean(type) || participants !== null || kidFriendly === true;
}

/** Build the /filter querystring, appending only the params that are set. */
function buildFilterQuery({ type, participants, kidFriendly }) {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (participants !== null) params.set("participants", String(participants));
  if (kidFriendly) params.set("kidFriendly", "true");
  return params.toString();
}

/** Pick one random element from an array. */
function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// --- UI state helpers ---

function setLoading(isLoading) {
  suggestBtn.disabled = isLoading;
  againBtn.disabled = isLoading;
  if (isLoading) {
    setStatus("Finding an activity\u2026");
    card.hidden = true;
  }
}

function setStatus(message, isError = false) {
  statusEl.textContent = message || "";
  statusEl.classList.toggle("status--error", Boolean(isError));
}

/** Render one activity object into the card. Guards every field (untrusted JSON). */
function renderCard(activity) {
  const a = activity && typeof activity === "object" ? activity : {};

  cardActivity.textContent =
    typeof a.activity === "string" && a.activity ? a.activity : "Untitled activity";
  cardType.textContent = typeof a.type === "string" && a.type ? a.type : "\u2014";
  cardParticipants.textContent =
    typeof a.participants === "number" ? String(a.participants) : "\u2014";
  cardPrice.textContent = priceLabel(a.price);
  cardDuration.textContent =
    typeof a.duration === "string" && a.duration ? a.duration : "\u2014";
  cardAccessibility.textContent =
    typeof a.accessibility === "string" && a.accessibility ? a.accessibility : "\u2014";
  cardKid.textContent = a.kidFriendly === true ? "Yes" : "No";

  const link = typeof a.link === "string" ? a.link.trim() : "";
  if (link) {
    cardLink.href = link;
    cardLinkWrap.hidden = false;
  } else {
    cardLink.removeAttribute("href");
    cardLinkWrap.hidden = true;
  }

  card.hidden = false;
  setStatus("");
}

/**
 * Core suggestion flow. When filters are provided (re-roll) they are used as-is;
 * otherwise the current form values are read.
 */
async function suggest(filters) {
  const activeFilters = filters || readFilters();
  lastFilters = activeFilters;

  setLoading(true);

  try {
    let data;

    if (anyFilterSet(activeFilters)) {
      const query = buildFilterQuery(activeFilters);
      const res = await fetch(`${API_BASE}/filter?${query}`);
      data = await res.json().catch(() => null);

      // Empty state: API error object or empty array -> no matches.
      if (!data || (data && typeof data === "object" && "error" in data)) {
        showEmpty();
        return;
      }
      if (!Array.isArray(data) || data.length === 0) {
        showEmpty();
        return;
      }
      renderCard(pickRandom(data));
    } else {
      const res = await fetch(`${API_BASE}/random`);
      data = await res.json().catch(() => null);

      if (!data || (typeof data === "object" && "error" in data)) {
        showEmpty();
        return;
      }
      renderCard(data);
    }

    // We have a successful suggestion; reveal the re-roll control.
    againBtn.hidden = false;
  } catch (err) {
    card.hidden = true;
    setStatus("Something went wrong reaching the activity service. Please try again.", true);
  } finally {
    setLoading(false);
  }
}

function showEmpty() {
  card.hidden = true;
  setStatus("No activities matched those filters. Try loosening them and suggest again.");
}

// --- Wiring ---

form.addEventListener("submit", (event) => {
  event.preventDefault();
  suggest();
});

againBtn.addEventListener("click", () => {
  // Re-roll with the same filters used for the previous suggestion.
  suggest(lastFilters || readFilters());
});
