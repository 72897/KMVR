const test = require("node:test");
const assert = require("node:assert/strict");
const { quote, quoteAll, trackingNumber, isTrackingNumber, progress } = require("../shipping");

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
