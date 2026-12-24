const { test } = require("node:test");
const assert = require("node:assert/strict");
const { STOCKS, TICK_MS, priceAt, quote, history, startOfDayInIndia } = require("../src/market");

const now = Date.UTC(2026, 11, 24, 12);

test("the same moment always gives the same price", () => {
  const start = Math.floor(now / TICK_MS) * TICK_MS;
  assert.equal(priceAt("INFY", start), priceAt("INFY", start + TICK_MS - 1));
});

test("prices stay realistic all year", () => {
  for (const { symbol, base } of STOCKS) {
    const seen = new Set();
    for (let day = 0; day < 365; day++) {
      const price = priceAt(symbol, now + day * 86_400_000);
      assert.ok(price > base * 0.9 && price < base * 1.1, `${symbol} was ${price}`);
      assert.equal(price % 5, 0);
      seen.add(price);
    }
    assert.ok(seen.size > 100, `${symbol} should move`);
  }
});

test("the day starts at midnight in India", () => {
  assert.equal(new Date(startOfDayInIndia(Date.UTC(2026, 11, 24, 18, 29))).toISOString(), "2026-12-23T18:30:00.000Z");
  assert.equal(new Date(startOfDayInIndia(Date.UTC(2026, 11, 24, 18, 30))).toISOString(), "2026-12-24T18:30:00.000Z");
});

test("history ends now, and unknown stocks give nothing", () => {
  const points = history("TCS", now);
  assert.equal(points.length, 61);
  assert.equal(points.at(-1).price, quote("TCS", now).price);
  assert.equal(history("NOPE"), null);
  assert.equal(priceAt("NOPE", now), null);
});
