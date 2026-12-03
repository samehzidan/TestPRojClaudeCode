import { BookingForm } from "@/app/components/BookingForm";

export default function HomePage() {
  return (
    <main>
      <section id="book" className="section booking-section">
        <div className="container booking">
          <div className="booking-intro">
            <p className="eyebrow">Free consultation</p>
            <h2>Book an appointment with a sales representative</h2>
            <p>
              Meet in our office, on your site or by video call. Consultations last about 45 minutes, and
              you&apos;ll leave with a clear idea of scope, timeline and budget.
            </p>
            <ul className="checklist">
              <li>No obligation and no cost</li>
              <li>Monday – Saturday, 9:00 – 17:00</li>
              <li>Confirmation sent by email</li>
            </ul>
          </div>
          <BookingForm />
        </div>
      </section>
    </main>
  );
}
