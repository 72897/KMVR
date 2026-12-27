// Prices are demo rates in rupees. "divisor" turns cm3 into the kilos a carrier charges for.
const MODES = {
  sea: { name: "Sea", divisor: 1000, perKg: 18, minimum: 2500, days: 28, carbon: 0.016 },
  rail: { name: "Rail", divisor: 3000, perKg: 24, minimum: 1500, days: 12, carbon: 0.028 },
  road: { name: "Road", divisor: 4000, perKg: 32, minimum: 900, days: 7, carbon: 0.105 },
  air: { name: "Air", divisor: 6000, perKg: 240, minimum: 1800, days: 4, carbon: 0.602 },
};
const STAGES = [
  [0, "Booked"],
  [0.1, "Picked up"],
  [0.25, "In transit"],
  [0.8, "Customs clearance"],
  [1, "Delivered"],
];
const DAY = 24 * 60 * 60 * 1000;

function quote(mode, { weight, length, width, height }) {
  const rate = MODES[mode];
  if (![weight, length, width, height].every((value) => value > 0 && Number.isFinite(value))) return null;
  const volumeWeight = (length * width * height) / rate.divisor;
  const chargeable = Math.max(weight, volumeWeight);
  return {
    mode,
    chargeable: Math.round(chargeable * 10) / 10,
    byVolume: volumeWeight > weight,
    price: Math.round(Math.max(rate.minimum, chargeable * rate.perKg)),
    days: rate.days,
  };
}

/** Rough kilos of CO2 for the real weight. "carbon" is kilos per tonne and kilometre. */
const footprint = (mode, weight, km = 2000) => Math.round((weight / 1000) * km * MODES[mode].carbon * 10) / 10;

/** 1.2% of the value, but never less than 150 rupees. Nothing for goods without a value. */
const insurance = (value) => (value > 0 ? Math.max(150, Math.round(value * 0.012)) : 0);

const quoteAll = (parcel) =>
  Object.keys(MODES).map((mode) => quote(mode, parcel)).filter(Boolean).sort((a, b) => a.price - b.price);

/** The list is sorted by price, so the first offer is the cheapest one. */
function label(offer, offers) {
  if (offer.days === Math.min(...offers.map((other) => other.days))) return offer === offers[0] ? "Cheapest and fastest" : "Fastest";
  return offer === offers[0] ? "Cheapest" : "";
}

// The last digit is a checksum, so a mistyped tracking number is noticed at once.
const checkDigit = (digits) => [...digits].reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 7), 0) % 10;

function trackingNumber(random = Math.random) {
  const digits = Array.from({ length: 8 }, () => Math.floor(random() * 10)).join("");
  return `KMVR${digits}${checkDigit(digits)}`;
}

function isTrackingNumber(text) {
  const match = /^KMVR(\d{8})(\d)$/.exec(text);
  return Boolean(match) && checkDigit(match[1]) === Number(match[2]);
}

function progress(shipment, now = Date.now()) {
  const share = (now - new Date(shipment.bookedAt)) / (MODES[shipment.mode].days * DAY);
  const reached = STAGES.filter(([from]) => share >= from).length;
  return {
    stage: STAGES[Math.max(reached, 1) - 1][1],
    steps: STAGES.map(([from, name], i) => ({ name, done: i < Math.max(reached, 1) })),
    arrives: new Date(new Date(shipment.bookedAt).getTime() + MODES[shipment.mode].days * DAY),
  };
}

/** Text that a spreadsheet would run as a formula gets an apostrophe in front. */
function toCsv(shipments, now = Date.now()) {
  const cell = (value) => {
    const text = String(value ?? "");
    return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  };
  const rows = shipments.map((item) => [item.number, item.from, item.to, MODES[item.mode].name, item.price, progress(item, now).stage, item.bookedAt.slice(0, 10)]);
  return [["Number", "From", "To", "By", "Price", "Stage", "Booked"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

if (typeof module !== "undefined") module.exports = { MODES, quote, insurance, footprint, quoteAll, label, trackingNumber, isTrackingNumber, progress, toCsv };
