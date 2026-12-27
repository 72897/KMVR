const test = require("node:test");
const assert = require("node:assert/strict");
const shipping = require("../shipping");
const { quote, quoteAll, trackingNumber, isTrackingNumber, progress } = shipping;

test("a light but large box is charged by volume", () => {
  const box = quote("air", { weight: 2, length: 60, width: 50, height: 40 });
  assert.deepEqual([box.chargeable, box.byVolume, box.price], [20, true, 4800]);
});
test("small parcels pay the minimum", () => {
  assert.equal(quote("sea", { weight: 1, length: 10, width: 10, height: 10 }).price, 2500);
});
test("quotes are sorted by price, and bad sizes give none", () => {
  const prices = quoteAll({ weight: 100, length: 50, width: 50, height: 50 }).map((q) => q.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  assert.deepEqual(quoteAll({ weight: 0, length: 1, width: 1, height: 1 }), []);
});
test("tracking numbers catch a wrong digit", () => {
  const number = trackingNumber();
  assert.ok(isTrackingNumber(number));
  const wrong = number.slice(0, -1) + ((Number(number.at(-1)) + 1) % 10);
  assert.ok(!isTrackingNumber(wrong));
  assert.ok(!isTrackingNumber("KMVR1"));
});
test("progress follows the transit time", () => {
  const start = Date.UTC(2026, 0, 1);
  const at = (days) => progress({ mode: "sea", bookedAt: new Date(start) }, start + days * 86400000).stage;
  assert.deepEqual([at(0), at(3), at(10), at(23), at(28)], ["Booked", "Picked up", "In transit", "Customs clearance", "Delivered"]);
});

test("rail is slower than road but cheaper for heavy goods", () => {
  const parcel = { weight: 1000, length: 100, width: 100, height: 100 };
  const [rail, road] = [quote("rail", parcel), quote("road", parcel)];
  assert.ok(rail.days > road.days && rail.price < road.price);
});

test("the cheapest and the fastest offer are marked", () => {
  const offers = quoteAll({ weight: 500, length: 100, width: 100, height: 100 });
  const labels = Object.fromEntries(offers.map((offer) => [offer.mode, shipping.label(offer, offers)]));
  assert.equal(labels[offers[0].mode], "Cheapest");
  assert.equal(labels.air, "Fastest");
  assert.equal(shipping.label(offers[0], [offers[0]]), "Cheapest and fastest");
});

test("insurance is 1.2% with a minimum", () => {
  assert.equal(shipping.insurance(100000), 1200);
  assert.equal(shipping.insurance(500), 150);
  assert.equal(shipping.insurance(0), 0);
  assert.equal(shipping.insurance(NaN), 0);
});

test("sea has the smallest footprint and air the largest", () => {
  const [sea, road, air] = ["sea", "road", "air"].map((mode) => shipping.footprint(mode, 1000));
  assert.deepEqual([sea, road, air], [32, 210, 1204]);
  assert.equal(shipping.footprint("road", 500, 100), 5.3);
});

test("the CSV file quotes text and disarms formulas", () => {
  const bookedAt = "2026-01-10T08:00:00.000Z";
  const csv = shipping.toCsv([{ number: "KMVR1", from: '=1+1', to: 'New "Delhi"', mode: "road", price: 900, bookedAt }], Date.parse(bookedAt));
  assert.equal(csv.split("\r\n")[1], `"KMVR1","'=1+1","New ""Delhi""","Road","900","Booked","2026-01-10"`);
});
