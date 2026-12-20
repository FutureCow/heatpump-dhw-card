// node --test test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

let Card;
globalThis.HTMLElement = class { querySelectorAll() { return []; } querySelector() { return null; } };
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

function render({ forecast = quarters, slots = [], mode = "idle" } = {}) {
  const card = new Card();
  card.setConfig({ temp_sensor: "t", mode_sensor: "m", next_heating_sensor: "n", price_forecast_sensor: "p" });
  card.hass = { states: {
    t: { state: "47.1", attributes: {} }, m: { state: mode, attributes: {} },
    n: { state: iso(now + 8 * HOUR), attributes: { planned_heating_slots: slots } },
    p: { state: "0.3", attributes: { forecast } },
  } };
  return card.innerHTML;
}
const count = (html, text) => html.split(text).length - 1;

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
