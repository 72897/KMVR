const KEY = "kmvr-shipments";
const $ = (id) => document.getElementById(id);
const rupees = (value) => value.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const day = (date) => new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

let shipments = [];
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (Array.isArray(saved)) shipments = saved;
} catch {
  // start with an empty list when the saved data cannot be read
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text ?? "";
  if (className) node.className = className;
  return node;
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(shipments));
  drawShipments();
}

function drawShipments() {
  $("shipments").replaceChildren(
    ...shipments.map((shipment) => {
      const row = element("li");
      const open = element("button", shipment.number, "link");
      open.addEventListener("click", () => track(shipment.number));
      const remove = element("button", "Remove", "link");
      remove.setAttribute("aria-label", `Remove ${shipment.number}`);
      remove.addEventListener("click", () => {
        shipments = shipments.filter((other) => other !== shipment);
        save();
      });
      row.append(open, element("span", `${shipment.from} to ${shipment.to}, ${progress(shipment).stage}`), remove);
      return row;
    })
  );
  $("no-shipments").hidden = shipments.length > 0;
  $("export").hidden = shipments.length === 0;
}

function track(text) {
  const number = text.trim().toUpperCase();
  const shipment = shipments.find((item) => item.number === number);
  $("track-number").value = number;
  const result = $("track-result");
  if (!shipment) {
    result.replaceChildren(
      element("p", isTrackingNumber(number) ? "This shipment was not booked in this browser." : "This is not a valid tracking number. Check the digits.")
    );
    return;
  }
  const { steps, arrives } = progress(shipment);
  const list = element("ol", "", "steps");
  list.append(...steps.map((step) => element("li", step.name, step.done ? "done" : "")));
  const copy = element("button", "Copy link", "link");
  copy.addEventListener("click", async () => {
    const link = `${location.href.split("#")[0]}#track=${number}`;
    copy.textContent = await navigator.clipboard.writeText(link).then(() => "Copied", () => link);
  });
  result.replaceChildren(
    element("p", `${shipment.from} to ${shipment.to} by ${MODES[shipment.mode].name.toLowerCase()}, expected on ${day(arrives)}`),
    list,
    copy
  );
  result.scrollIntoView({ block: "nearest" });
}

function book(details, offer) {
  const shipment = { number: trackingNumber(), ...details, mode: offer.mode, price: offer.price + (details.insurance || 0), bookedAt: new Date().toISOString() };
  shipments.unshift(shipment);
  save();
  $("quotes").replaceChildren(element("p", `Booked. Your tracking number is ${shipment.number}.`));
  track(shipment.number);
}

$("quote-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  const parcel = Object.fromEntries(["weight", "length", "width", "height"].map((key) => [key, Number(form[key])]));
  const details = { from: form.from.trim(), to: form.to.trim() };
  const cover = insurance(Number(form.value));
  if (cover) details.insurance = cover;
  $("quotes").replaceChildren(
    ...quoteAll(parcel).map((offer, _, offers) => {
      const card = element("div", "", "quote");
      const button = element("button", `Book ${MODES[offer.mode].name.toLowerCase()}`);
      button.addEventListener("click", () => book(details, offer));
      card.append(
        element("h3", MODES[offer.mode].name),
        element("em", label(offer, offers)),
        element("strong", rupees(offer.price + cover)),
        ...(cover ? [element("span", `${rupees(cover)} of this is insurance`)] : []),
        element("span", `${offer.days} days`),
        element("span", `About ${footprint(offer.mode, parcel.weight)} kg CO₂ for 2,000 km`),
        element("span", `${offer.chargeable} kg charged${offer.byVolume ? ", by volume" : ""}`),
        button
      );
      return card;
    })
  );
});

$("track-form").addEventListener("submit", (event) => {
  event.preventDefault();
  track($("track-number").value);
});

$("export").addEventListener("click", () => {
  const link = element("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff", toCsv(shipments)], { type: "text/csv" }));
  link.download = "shipments.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

// index.html#track=KMVR123456789 opens that shipment
function openFromLink() {
  const number = new URLSearchParams(location.hash.slice(1)).get("track");
  if (number) track(number);
}
window.addEventListener("hashchange", openFromLink);

drawShipments();
openFromLink();
