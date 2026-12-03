import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Booking } from "./booking";

// Demo storage: a JSON file on the server's disk. Swap for a database before production.
const DATA_FILE = path.join(process.cwd(), "data", "bookings.json");

export async function readBookings(): Promise<Booking[]> {
  try {
    return JSON.parse(await fs.readFile(DATA_FILE, "utf8")) as Booking[];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

export async function writeBookings(bookings: Booking[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(bookings, null, 2));
  await fs.rename(tmp, DATA_FILE);
}

// Serialises read-modify-write so two submissions in this process can't take the same slot.
let queue: Promise<unknown> = Promise.resolve();
export function withBookingsLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}
