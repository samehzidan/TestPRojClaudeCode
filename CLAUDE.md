# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Marketing site for "RidgeFoster Construction" (renamed from "Stonebridge" — see Legacy names below) with an appointment booking flow. It is mid-migration to Next.js (App Router, TypeScript):

- **Static site** (`index.html`, `script.js`, `styles.css`): the full live page; bookings saved in the visitor's browser.
- **Next.js app** (`app/`, `lib/`): so far only the booking section, as the `BookingForm` component; bookings saved on the server.

There are no tests or linter.

## Commands

- Next.js: `npm install`, then `npm run dev` (http://localhost:3000), `npm run build`, `npm run typecheck`.
- Static site: open `index.html` directly, or serve the folder (e.g. `python3 -m http.server`).
- Syntax-check the static script: `node --check script.js`.

## Conventions

- Use 2-space indentation.
- Prefer named exports.
- All API routes go in `app/api/`.
- Use server actions instead of API routes where possible.

## Architecture

### Next.js booking

- `lib/booking.ts` is the single source of booking rules (reps, slots, opening hours, date window, `validateBooking`, `findFreeRep`). It is imported by both the client component and the server actions, so it must stay free of server-only and browser-only APIs.
- `app/actions.ts` holds the server actions: `getAvailability` (free times for a date + rep) and `createBooking` (re-validates, re-checks the slot under a lock, saves). There are no API routes.
- `lib/booking-store.ts` (`server-only`) stores bookings in `data/bookings.json` (gitignored). Demo only: the lock is per-process, so this needs a real database before deploying to more than one instance.
- `app/components/BookingForm.tsx` is a client component that reuses the class names from `styles.css`, which `app/layout.tsx` imports globally. Its date limits are set after mount so they follow the visitor's clock.

### Static site

- `index.html` holds all page content and the booking form markup. Two pieces are empty placeholders that `script.js` fills at load: the team grid (`#teamList`) and the representative `<select>` (`#rep`). The confirmation `<dialog id="confirmDialog">` is also populated by the script.
- `script.js` is loaded at the end of `<body>` and runs top to bottom with no modules. Its data constants at the top drive the page:
  - `REPS` — sales reps; adding/removing one updates both the team section and the booking dropdown.
  - `TIME_SLOTS` — hourly slots. Business rules live in `renderSlots()` and the `date` validator: closed Sundays, Saturdays end before 14:00, bookable dates are tomorrow through +60 days.
- Booking persistence is demo-only: bookings are an array in `localStorage` under `STORAGE_KEY`. There is no backend. A rep is "busy" if any stored booking matches rep+date+time; choosing "any" picks the first free rep (`findRep`). Availability is re-checked on submit.
- Validation: each entry in the `validators` map is keyed by an element id, returns `true` or an error string, and writes into the `.error` element inside that input's `.field` wrapper. Adding a validated field means adding the input with a matching id inside a `.field` with an `.error` child, plus a `validators` entry.
- `styles.css` uses CSS custom properties defined in `:root` (brand accent `--accent`, colors, radius, shadow); reuse them rather than hard-coding colors.

## Legacy names

- `LEGACY_STORAGE_KEY = "stonebridge_bookings"` is intentional: a one-time migration at script start moves old bookings to `ridgefoster_bookings`. Don't remove it.
- Booking references still use the `SB-` prefix (from Stonebridge), in both `script.js` and `app/actions.ts`.
- `REPS` and the slot rules are duplicated between `script.js` and `lib/booking.ts`; change both until the static site is retired.
