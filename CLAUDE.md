# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Static marketing site for "RidgeFoster Construction" (renamed from "Stonebridge" — see Legacy names below) with a client-side appointment booking flow. Plain HTML/CSS/JS: no framework, no package.json, no build step, no tests, no linter.

## Commands

- Run locally: open `index.html` directly, or serve the folder (e.g. `python3 -m http.server`) and visit http://localhost:8000.
- Syntax-check the script: `node --check script.js`.

## Architecture

- `index.html` holds all page content and the booking form markup. Two pieces are empty placeholders that `script.js` fills at load: the team grid (`#teamList`) and the representative `<select>` (`#rep`). The confirmation `<dialog id="confirmDialog">` is also populated by the script.
- `script.js` is loaded at the end of `<body>` and runs top to bottom with no modules. Its data constants at the top drive the page:
  - `REPS` — sales reps; adding/removing one updates both the team section and the booking dropdown.
  - `TIME_SLOTS` — hourly slots. Business rules live in `renderSlots()` and the `date` validator: closed Sundays, Saturdays end before 14:00, bookable dates are tomorrow through +60 days.
- Booking persistence is demo-only: bookings are an array in `localStorage` under `STORAGE_KEY`. There is no backend. A rep is "busy" if any stored booking matches rep+date+time; choosing "any" picks the first free rep (`findRep`). Availability is re-checked on submit.
- Validation: each entry in the `validators` map is keyed by an element id, returns `true` or an error string, and writes into the `.error` element inside that input's `.field` wrapper. Adding a validated field means adding the input with a matching id inside a `.field` with an `.error` child, plus a `validators` entry.
- `styles.css` uses CSS custom properties defined in `:root` (brand accent `--accent`, colors, radius, shadow); reuse them rather than hard-coding colors.

## Legacy names

- `LEGACY_STORAGE_KEY = "stonebridge_bookings"` is intentional: a one-time migration at script start moves old bookings to `ridgefoster_bookings`. Don't remove it.
- Booking references still use the `SB-` prefix (from Stonebridge).
