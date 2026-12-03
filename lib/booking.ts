// Booking rules shared by the client form and the server actions.
// Keep this file free of server-only and browser-only APIs.

export type Rep = { id: string; name: string; role: string; initials: string };

export const REPS: Rep[] = [
  { id: "sarah", name: "Sarah Mitchell", role: "Residential projects", initials: "SM" },
  { id: "omar", name: "Omar Haddad", role: "Commercial buildings", initials: "OH" },
  { id: "lena", name: "Lena Novak", role: "Renovation & remodeling", initials: "LN" },
  { id: "james", name: "James Carter", role: "Design & build", initials: "JC" },
];

export const TIME_SLOTS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];

export const PROJECT_TYPES = [
  "Residential construction",
  "Commercial building",
  "Renovation & remodeling",
  "Design & build",
  "Project management",
  "Other",
];

export const BUDGETS = ["Under $50,000", "$50,000 – $250,000", "$250,000 – $1M", "Over $1M"];

export const MEETING_TYPES = ["Office visit", "Site visit", "Video call"];

export const ANY_REP = "any";
export const BOOKING_WINDOW_DAYS = 60;

export type BookingInput = {
  name: string;
  phone: string;
  email: string;
  projectType: string;
  budget: string;
  notes: string;
  rep: string; // a rep id or ANY_REP
  meetingType: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
};

export type Booking = Omit<BookingInput, "rep"> & {
  ref: string;
  repId: string;
  createdAt: string;
};

export type BookingErrors = Partial<Record<keyof BookingInput, string>>;

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Bookable dates run from tomorrow through BOOKING_WINDOW_DAYS ahead.
export function getDateRange(today: Date = new Date()): { min: string; max: string } {
  const min = new Date(today);
  min.setDate(min.getDate() + 1);
  const max = new Date(today);
  max.setDate(max.getDate() + BOOKING_WINDOW_DAYS);
  return { min: toISODate(min), max: toISODate(max) };
}

// Opening hours: closed Sundays, Saturdays finish before 14:00.
export function getOpeningTimes(date: string): string[] {
  const day = parseISODate(date).getDay();
  if (day === 0) return [];
  if (day === 6) return TIME_SLOTS.filter((t) => t < "14:00");
  return TIME_SLOTS;
}

type SlotOwner = Pick<Booking, "repId" | "date" | "time">;

// The rep who would take this slot: the chosen rep if free, or the first free rep for ANY_REP.
export function findFreeRep(
  repChoice: string,
  date: string,
  time: string,
  bookings: SlotOwner[],
): string | null {
  const candidates = repChoice === ANY_REP ? REPS.map((r) => r.id) : [repChoice];
  return (
    candidates.find(
      (id) => !bookings.some((b) => b.repId === id && b.date === date && b.time === time),
    ) ?? null
  );
}

export function validateBooking(
  input: BookingInput,
  range: { min: string; max: string } = getDateRange(),
): BookingErrors {
  const errors: BookingErrors = {};
  if (input.name.trim().length < 2) errors.name = "Please enter your full name.";
  if (!/^[+\d][\d\s()-]{6,}$/.test(input.phone.trim())) errors.phone = "Please enter a valid phone number.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) errors.email = "Please enter a valid email address.";
  if (!PROJECT_TYPES.includes(input.projectType)) errors.projectType = "Please select a project type.";
  if (input.budget && !BUDGETS.includes(input.budget)) errors.budget = "Please select a budget.";
  if (input.rep !== ANY_REP && !REPS.some((r) => r.id === input.rep)) errors.rep = "Please select a representative.";
  if (!MEETING_TYPES.includes(input.meetingType)) errors.meetingType = "Please select a meeting type.";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = "Please choose a date.";
  } else if (input.date < range.min || input.date > range.max) {
    errors.date = `Please choose a date within the next ${BOOKING_WINDOW_DAYS} days.`;
  } else if (parseISODate(input.date).getDay() === 0) {
    errors.date = "We're closed on Sundays.";
  }

  if (!input.time) {
    errors.time = "Please choose a time.";
  } else if (!errors.date && !getOpeningTimes(input.date).includes(input.time)) {
    errors.time = "Please choose one of the available times.";
  }
  return errors;
}
