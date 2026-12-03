"use server";

import {
  type Booking,
  type BookingErrors,
  type BookingInput,
  REPS,
  findFreeRep,
  getOpeningTimes,
  validateBooking,
} from "@/lib/booking";
import { readBookings, withBookingsLock, writeBookings } from "@/lib/booking-store";

export type Slot = { time: string; free: boolean };

export async function getAvailability(date: string, repChoice: string): Promise<Slot[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const bookings = await readBookings();
  return getOpeningTimes(date).map((time) => ({
    time,
    free: findFreeRep(repChoice, date, time, bookings) !== null,
  }));
}

export type CreateBookingResult =
  | { ok: true; booking: Booking; repName: string }
  | { ok: false; errors: BookingErrors };

export async function createBooking(input: BookingInput): Promise<CreateBookingResult> {
  const errors = validateBooking(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return withBookingsLock(async () => {
    const bookings = await readBookings();
    const repId = findFreeRep(input.rep, input.date, input.time, bookings);
    if (!repId) {
      return { ok: false, errors: { time: "Sorry, that time was just taken. Please pick another." } };
    }

    const { rep: _rep, ...details } = input;
    const booking: Booking = {
      ...details,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      notes: input.notes.trim(),
      ref: "SB-" + Date.now().toString(36).toUpperCase(),
      repId,
      createdAt: new Date().toISOString(),
    };
    await writeBookings([...bookings, booking]);
    const repName = REPS.find((r) => r.id === repId)?.name ?? repId;
    return { ok: true, booking, repName };
  });
}
