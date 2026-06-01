// Prices are demo rates in rupees. "divisor" turns cm3 into the kilos a carrier charges for.
const MODES = {
  sea: { name: "Sea", divisor: 1000, perKg: 18, minimum: 2500, days: 28 },
  road: { name: "Road", divisor: 4000, perKg: 32, minimum: 900, days: 7 },
  air: { name: "Air", divisor: 6000, perKg: 240, minimum: 1800, days: 4 },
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

const quoteAll = (parcel) =>
  Object.keys(MODES).map((mode) => quote(mode, parcel)).filter(Boolean).sort((a, b) => a.price - b.price);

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

if (typeof module !== "undefined") module.exports = { MODES, quote, quoteAll, trackingNumber, isTrackingNumber, progress };
