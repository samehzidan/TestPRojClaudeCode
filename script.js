// ---------- Data ----------
const REPS = [
  { id: "sarah", name: "Sarah Mitchell", role: "Residential projects", initials: "SM" },
  { id: "omar", name: "Omar Haddad", role: "Commercial buildings", initials: "OH" },
  { id: "lena", name: "Lena Novak", role: "Renovation & remodeling", initials: "LN" },
  { id: "james", name: "James Carter", role: "Design & build", initials: "JC" },
];
const TIME_SLOTS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];
const STORAGE_KEY = "ridgefoster_bookings";
const LEGACY_STORAGE_KEY = "stonebridge_bookings"; // pre-rebrand key

// ---------- Storage (demo only: bookings live in this browser) ----------
// One-time move of bookings saved under the old brand's key.
(function migrateLegacyBookings() {
  try {
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === null) return;
    if (localStorage.getItem(STORAGE_KEY) === null) {
      localStorage.setItem(STORAGE_KEY, legacy);
    }
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch { /* storage unavailable: nothing to migrate */ }
})();

function loadBookings() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveBookings(list) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

// ---------- Helpers ----------
const $ = (sel) => document.querySelector(sel);
const pad = (n) => String(n).padStart(2, "0");
const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISODate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };

// ---------- Nav ----------
const toggle = $(".nav-toggle");
const links = $(".nav-links");
toggle.addEventListener("click", () => {
  const open = links.classList.toggle("open");
  toggle.setAttribute("aria-expanded", open);
});
links.addEventListener("click", (e) => {
  if (e.target.tagName === "A") { links.classList.remove("open"); toggle.setAttribute("aria-expanded", false); }
});
$("#year").textContent = new Date().getFullYear();

// ---------- Team + rep select ----------
const teamList = $("#teamList");
const repSelect = $("#rep");
repSelect.innerHTML = `<option value="any">No preference – match me</option>` +
  REPS.map((r) => `<option value="${r.id}">${r.name} (${r.role})</option>`).join("");

teamList.innerHTML = REPS.map((r) => `
  <article class="member">
    <div class="avatar" aria-hidden="true">${r.initials}</div>
    <h3>${r.name}</h3>
    <p class="role">${r.role}</p>
    <button type="button" data-rep="${r.id}">Book with ${r.name.split(" ")[0]}</button>
  </article>`).join("");

teamList.addEventListener("click", (e) => {
  const id = e.target.dataset.rep;
  if (!id) return;
  repSelect.value = id;
  renderSlots();
  $("#book").scrollIntoView({ behavior: "smooth" });
});

// ---------- Date & time slots ----------
const dateInput = $("#date");
const slotsEl = $("#slots");
let selectedSlot = null;

const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
const maxDate = new Date(); maxDate.setDate(maxDate.getDate() + 60);
dateInput.min = toISODate(tomorrow);
dateInput.max = toISODate(maxDate);

// Is a rep free at this date/time?
function isRepFree(repId, date, time, bookings) {
  return !bookings.some((b) => b.repId === repId && b.date === date && b.time === time);
}
// Pick a free rep for "any", otherwise check the chosen one
function findRep(repChoice, date, time, bookings) {
  const candidates = repChoice === "any" ? REPS.map((r) => r.id) : [repChoice];
  return candidates.find((id) => isRepFree(id, date, time, bookings)) || null;
}

function renderSlots() {
  selectedSlot = null;
  const date = dateInput.value;
  if (!date) {
    slotsEl.innerHTML = `<p class="muted">Choose a date to see available times.</p>`;
    return;
  }
  if (parseISODate(date).getDay() === 0) {
    slotsEl.innerHTML = `<p class="muted">We're closed on Sundays. Please choose another day.</p>`;
    return;
  }
  const isSaturday = parseISODate(date).getDay() === 6;
  const times = isSaturday ? TIME_SLOTS.filter((t) => t < "14:00") : TIME_SLOTS;
  const bookings = loadBookings();

  slotsEl.innerHTML = times.map((t) => {
    const free = !!findRep(repSelect.value, date, t, bookings);
    return `<button type="button" class="slot" role="radio" aria-checked="false" data-time="${t}" ${free ? "" : "disabled"}>${t}</button>`;
  }).join("");
}

slotsEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".slot");
  if (!btn || btn.disabled) return;
  slotsEl.querySelectorAll(".slot").forEach((s) => s.setAttribute("aria-checked", "false"));
  btn.setAttribute("aria-checked", "true");
  selectedSlot = btn.dataset.time;
  $("#slotError").textContent = "";
});

dateInput.addEventListener("change", () => { validateField("date"); renderSlots(); });
repSelect.addEventListener("change", renderSlots);

// ---------- Validation ----------
const validators = {
  name: (v) => v.trim().length >= 2 || "Please enter your full name.",
  phone: (v) => /^[+\d][\d\s()-]{6,}$/.test(v.trim()) || "Please enter a valid phone number.",
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || "Please enter a valid email address.",
  projectType: (v) => !!v || "Please select a project type.",
  date: (v) => {
    if (!v) return "Please choose a date.";
    if (v < dateInput.min || v > dateInput.max) return "Please choose a date within the next 60 days.";
    if (parseISODate(v).getDay() === 0) return "We're closed on Sundays.";
    return true;
  },
};

function validateField(name) {
  const input = document.getElementById(name);
  const field = input.closest(".field");
  const result = validators[name](input.value);
  const ok = result === true;
  field.classList.toggle("invalid", !ok);
  field.querySelector(".error").textContent = ok ? "" : result;
  return ok;
}

Object.keys(validators).forEach((name) => {
  document.getElementById(name).addEventListener("blur", () => validateField(name));
});

// ---------- Submit ----------
const form = $("#bookingForm");
const dialog = $("#confirmDialog");

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const allValid = Object.keys(validators).map(validateField).every(Boolean);
  if (!selectedSlot) $("#slotError").textContent = "Please choose a time.";
  if (!allValid || !selectedSlot) {
    form.querySelector(".invalid input, .invalid select")?.focus();
    return;
  }

  const data = Object.fromEntries(new FormData(form));
  const bookings = loadBookings();
  const repId = findRep(data.rep, data.date, selectedSlot, bookings);
  if (!repId) {
    $("#slotError").textContent = "Sorry, that time was just taken. Please pick another.";
    renderSlots();
    return;
  }

  const rep = REPS.find((r) => r.id === repId);
  const booking = {
    ref: "SB-" + Date.now().toString(36).toUpperCase(),
    repId, date: data.date, time: selectedSlot,
    name: data.name.trim(), email: data.email.trim(), phone: data.phone.trim(),
    projectType: data.projectType, budget: data.budget, meetingType: data.meetingType,
    notes: data.notes.trim(), createdAt: new Date().toISOString(),
  };
  bookings.push(booking);
  saveBookings(bookings);

  // Show confirmation
  const prettyDate = parseISODate(booking.date).toLocaleDateString(undefined, {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  const rows = [
    ["Name", booking.name],
    ["Representative", `${rep.name}`],
    ["Date", prettyDate],
    ["Time", booking.time],
    ["Meeting", booking.meetingType],
    ["Project", booking.projectType],
  ];
  const dl = $("#confirmDetails");
  dl.replaceChildren(...rows.flatMap(([k, v]) => {
    const dt = document.createElement("dt"); dt.textContent = k;
    const dd = document.createElement("dd"); dd.textContent = v;
    return [dt, dd];
  }));
  $("#confirmRef").textContent = booking.ref;
  dialog.showModal();

  form.reset();
  renderSlots();
});

$("#closeDialog").addEventListener("click", () => dialog.close());
