"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { createBooking, getAvailability, type Slot } from "@/app/actions";
import {
  ANY_REP,
  BUDGETS,
  MEETING_TYPES,
  PROJECT_TYPES,
  REPS,
  getDateRange,
  parseISODate,
  validateBooking,
  type Booking,
  type BookingErrors,
  type BookingInput,
} from "@/lib/booking";

const EMPTY_FORM: BookingInput = {
  name: "",
  phone: "",
  email: "",
  projectType: "",
  budget: "",
  notes: "",
  rep: ANY_REP,
  meetingType: MEETING_TYPES[0],
  date: "",
  time: "",
};

type Confirmation = { booking: Booking; repName: string };

type BookingFormProps = {
  /** Rep id to preselect, e.g. from a "Book with…" button. */
  initialRep?: string;
  onBooked?: (booking: Booking) => void;
};

export function BookingForm({ initialRep = ANY_REP, onBooked }: BookingFormProps) {
  const [values, setValues] = useState<BookingInput>({ ...EMPTY_FORM, rep: initialRep });
  const [errors, setErrors] = useState<BookingErrors>({});
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [range, setRange] = useState<{ min: string; max: string } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [submitting, startSubmit] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const slotRequest = useRef(0);

  // Computed after mount so the date limits follow the visitor's clock, not the server's.
  useEffect(() => setRange(getDateRange()), []);

  useEffect(() => setValues((v) => ({ ...v, rep: initialRep })), [initialRep]);

  // Reload free times whenever the date or rep changes; ignore stale responses.
  useEffect(() => {
    if (!values.date) {
      setSlots(null);
      return;
    }
    const request = ++slotRequest.current;
    setLoadingSlots(true);
    getAvailability(values.date, values.rep)
      .then((result) => {
        if (request === slotRequest.current) setSlots(result);
      })
      .finally(() => {
        if (request === slotRequest.current) setLoadingSlots(false);
      });
  }, [values.date, values.rep]);

  useEffect(() => {
    if (confirmation) dialogRef.current?.showModal();
  }, [confirmation]);

  function update<K extends keyof BookingInput>(key: K, value: BookingInput[K]) {
    setValues((v) => {
      const next = { ...v, [key]: value };
      // A new date or rep invalidates the chosen time.
      if (key === "date" || key === "rep") next.time = "";
      return next;
    });
    if (key === "time") setErrors((e) => ({ ...e, time: undefined }));
  }

  function validateOne(key: keyof BookingInput) {
    if (!range) return;
    const message = validateBooking(values, range)[key];
    setErrors((e) => ({ ...e, [key]: message }));
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      formRef.current
        ?.querySelector<HTMLElement>(".invalid input, .invalid select, .invalid .slot:not(:disabled)")
        ?.focus();
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!range) return;
    const found = validateBooking(values, range);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError();
      return;
    }
    startSubmit(async () => {
      const result = await createBooking(values);
      if (!result.ok) {
        setErrors(result.errors);
        if (result.errors.time) {
          setValues((v) => ({ ...v, time: "" }));
          setSlots(await getAvailability(values.date, values.rep));
        }
        focusFirstError();
        return;
      }
      setConfirmation({ booking: result.booking, repName: result.repName });
      onBooked?.(result.booking);
      setValues({ ...EMPTY_FORM, rep: initialRep });
      setErrors({});
    });
  }

  const fieldClass = (key: keyof BookingInput) => (errors[key] ? "field invalid" : "field");
  const isSunday = values.date !== "" && parseISODate(values.date).getDay() === 0;

  return (
    <>
      <form ref={formRef} className="booking-form" noValidate onSubmit={handleSubmit}>
        <fieldset>
          <legend>1. Your details</legend>
          <div className="row">
            <div className={fieldClass("name")}>
              <label htmlFor="name">Full name *</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                required
                value={values.name}
                onChange={(e) => update("name", e.target.value)}
                onBlur={() => validateOne("name")}
              />
              <small className="error">{errors.name}</small>
            </div>
            <div className={fieldClass("phone")}>
              <label htmlFor="phone">Phone *</label>
              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                required
                value={values.phone}
                onChange={(e) => update("phone", e.target.value)}
                onBlur={() => validateOne("phone")}
              />
              <small className="error">{errors.phone}</small>
            </div>
          </div>
          <div className={fieldClass("email")}>
            <label htmlFor="email">Email *</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={(e) => update("email", e.target.value)}
              onBlur={() => validateOne("email")}
            />
            <small className="error">{errors.email}</small>
          </div>
        </fieldset>

        <fieldset>
          <legend>2. Your project</legend>
          <div className="row">
            <div className={fieldClass("projectType")}>
              <label htmlFor="projectType">Project type *</label>
              <select
                id="projectType"
                required
                value={values.projectType}
                onChange={(e) => update("projectType", e.target.value)}
                onBlur={() => validateOne("projectType")}
              >
                <option value="">Select…</option>
                {PROJECT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <small className="error">{errors.projectType}</small>
            </div>
            <div className="field">
              <label htmlFor="budget">Estimated budget</label>
              <select id="budget" value={values.budget} onChange={(e) => update("budget", e.target.value)}>
                <option value="">Not sure yet</option>
                {BUDGETS.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="notes">Tell us about your project</label>
            <textarea
              id="notes"
              rows={3}
              placeholder="Location, size, timeline, anything we should know…"
              value={values.notes}
              onChange={(e) => update("notes", e.target.value)}
            />
          </div>
        </fieldset>

        <fieldset>
          <legend>3. Appointment</legend>
          <div className="row">
            <div className={fieldClass("rep")}>
              <label htmlFor="rep">Sales representative</label>
              <select id="rep" value={values.rep} onChange={(e) => update("rep", e.target.value)}>
                <option value={ANY_REP}>No preference – match me</option>
                {REPS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.role})
                  </option>
                ))}
              </select>
              <small className="error">{errors.rep}</small>
            </div>
            <div className={fieldClass("meetingType")}>
              <label htmlFor="meetingType">Meeting type *</label>
              <select
                id="meetingType"
                required
                value={values.meetingType}
                onChange={(e) => update("meetingType", e.target.value)}
              >
                {MEETING_TYPES.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <small className="error">{errors.meetingType}</small>
            </div>
          </div>
          <div className={fieldClass("date")}>
            <label htmlFor="date">Date *</label>
            <input
              id="date"
              type="date"
              required
              min={range?.min}
              max={range?.max}
              value={values.date}
              onChange={(e) => update("date", e.target.value)}
              onBlur={() => validateOne("date")}
            />
            <small className="hint">Closed on Sundays.</small>
            <small className="error">{errors.date}</small>
          </div>
          <div className={fieldClass("time")}>
            <span className="label" id="slotsLabel">
              Available times *
            </span>
            <div className="slots" role="radiogroup" aria-labelledby="slotsLabel" aria-busy={loadingSlots}>
              {!values.date ? (
                <p className="muted">Choose a date to see available times.</p>
              ) : isSunday ? (
                <p className="muted">We&apos;re closed on Sundays. Please choose another day.</p>
              ) : !slots ? (
                <p className="muted">Loading available times…</p>
              ) : (
                slots.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    className="slot"
                    role="radio"
                    aria-checked={values.time === s.time}
                    disabled={!s.free}
                    onClick={() => update("time", s.time)}
                  >
                    {s.time}
                  </button>
                ))
              )}
            </div>
            <small className="error">{errors.time}</small>
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting || !range}>
          {submitting ? "Booking…" : "Confirm appointment"}
        </button>
      </form>

      <dialog ref={dialogRef} className="dialog" onClose={() => setConfirmation(null)}>
        {confirmation && <ConfirmationDetails {...confirmation} onDone={() => dialogRef.current?.close()} />}
      </dialog>
    </>
  );
}

function ConfirmationDetails({ booking, repName, onDone }: Confirmation & { onDone: () => void }) {
  const prettyDate = parseISODate(booking.date).toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const rows: [string, string][] = [
    ["Name", booking.name],
    ["Representative", repName],
    ["Date", prettyDate],
    ["Time", booking.time],
    ["Meeting", booking.meetingType],
    ["Project", booking.projectType],
  ];
  return (
    <div className="dialog-body">
      <div className="check" aria-hidden="true">
        ✓
      </div>
      <h2>Appointment confirmed</h2>
      <p>Thank you! Here are your booking details:</p>
      <dl className="details">
        {rows.map(([label, value]) => (
          <div key={label} style={{ display: "contents" }}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="muted">
        Reference: <strong>{booking.ref}</strong>
      </p>
      <button type="button" className="btn btn-primary btn-block" onClick={onDone}>
        Done
      </button>
    </div>
  );
}
