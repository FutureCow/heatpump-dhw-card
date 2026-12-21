// node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Just enough DOM: remembers what was written, and which parts were looked up in it.
class FakeElement extends EventTarget {
  #html = "";
  #found = {};
  static writes = [];
  get innerHTML() { return this.#html + Object.values(this.#found).map(part => part.innerHTML).join(""); }
  set innerHTML(html) { this.#html = html; this.#found = {}; FakeElement.writes.push(html); }
  querySelector(selector) { return this.#found[selector] ??= new FakeElement(); }
  querySelectorAll() { return []; }
}

let Card;
globalThis.HTMLElement = FakeElement;
globalThis.customElements = { define: (_name, cls) => { Card = cls; } };
globalThis.window = globalThis;
new Function(readFileSync(new URL("../heatpump-dhw-card.js", import.meta.url), "utf8"))();

const QUARTER = 900_000, HOUR = 3_600_000;
const now = Math.floor(Date.now() / HOUR) * HOUR;
const iso = (ms) => new Date(ms).toISOString();
const quarters = Array.from({ length: 160 }, (_, i) => ({
  start_date: iso(now + i * QUARTER), price_tax_included: { amount: 3_000_000 + i * 1000 },
}));
const hours = Array.from({ length: 40 }, (_, i) => ({ datetime: iso(now + i * HOUR), electricity_price: 3_000_000 + i * 1000 }));

function cardWith({ forecast = quarters, slots = [], mode = "idle" } = {}) {
  const card = new Card();
  card.setConfig({
    temp_sensor: "t", mode_sensor: "m", next_heating_sensor: "n", price_forecast_sensor: "p", power_sensor: "w",
    price_switch: "switch.schema", manual_switch: "switch.manual",
  });
  card.hass = { states: {
    t: { state: "47.1", attributes: {} }, m: { state: mode, attributes: {} },
    n: { state: iso(now + 8 * HOUR), attributes: { planned_heating_slots: slots } },
    p: { state: "0.3", attributes: { forecast } }, w: { state: "2", attributes: {} },
    "switch.schema": { state: "on", attributes: {} }, "switch.manual": { state: "off", attributes: {} },
  } };
  return card;
}
const render = (options) => cardWith(options).innerHTML;
const count = (html, text) => html.split(text).length - 1;

/** Home Assistant passes a new hass on every state change; returns what the card wrote for this one. */
function change(card, id, state) {
  FakeElement.writes = [];
  card.hass = { ...card._hass, states: { ...card._hass.states, [id]: { state, attributes: {} } } };
  return FakeElement.writes;
}

test("reads the Zonneplan quarter-hourly forecast", () => {
  const html = render();
  assert.match(html, /24u · 15min/);
  assert.match(html, /€0\.300/);
});

test("shows 24 hours for hourly prices too", () => assert.match(render({ forecast: hours }), /24u · 60min/));

test("planned quarters eight hours ahead are marked", () => {
  const slots = [0, 1, 2].map(i => iso(now + 8 * HOUR + i * QUARTER));
  assert.equal(count(render({ slots }), "rgba(255,255,255,0.45)"), 3);
});

test("duration is right when the planned quarters are not adjacent", () => {
  const slots = [0, 3, 4].map(i => iso(now + 8 * HOUR + i * QUARTER));
  assert.match(render({ slots }), /~45 min/);
});

test("a single planned quarter is 15 minutes", () => assert.match(render({ slots: [iso(now + 8 * HOUR)] }), /~15 min/));

test("price mode is shown as heating", () => {
  const html = render({ mode: "price" });
  assert.match(html, /Lage prijs/);
  assert.match(html, /Nu aan het verwarmen/);
});

test("vacation mode is shown as heating: the integration only reports it while the pump is on", () => {
  assert.match(render({ mode: "vacation" }), /Nu aan het verwarmen/);
});

// The card used to rebuild itself on every state change in the house, several times a second.
// A button replaced between press and release loses the mouse click (9 out of 30 at two changes
// a second; a tap on a touch screen came through).
test("a change elsewhere in the house leaves the card alone", () => {
  assert.deepEqual(change(cardWith(), "sensor.netto_vermogen", "812"), []);
});

test("a new reading leaves the buttons in place", () => {
  const written = change(cardWith(), "w", "360").join("");
  assert.match(written, /360 W/);
  assert.doesNotMatch(written, /<button/);
});

test("a button follows its switch", () => {
  const card = cardWith();
  assert.match(card.innerHTML, /○ UIT/);
  assert.match(change(card, "switch.manual", "on").join(""), /● AAN/);
});

test("a new card starts with the names from the README", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const documented = Object.fromEntries([...readme.matchAll(/^(\w+): (\w+\.heat_pump_dhw_\w+)/gm)].map(m => [m[1], m[2]]));
  const example = Card.getStubConfig();
  assert.ok(Object.keys(documented).length);
  assert.deepEqual(Object.fromEntries(Object.keys(documented).map(option => [option, example[option]])), documented);
});

test("a click on a button toggles its switch, a click beside it does nothing", () => {
  const card = cardWith(), calls = [];
  card._hass.callService = async (domain, service, data) => { calls.push([domain, service, data.entity_id]); };
  const controls = card.querySelector(".dhw-controls");
  const click = (button) => { controls.closest = () => button; controls.dispatchEvent(new Event("click")); };
  click({ dataset: { entity: "switch.schema" } });
  click({ dataset: { entity: "switch.manual" } });
  click(null);
  assert.deepEqual(calls, [["switch", "turn_off", "switch.schema"], ["switch", "turn_on", "switch.manual"]]);
});
