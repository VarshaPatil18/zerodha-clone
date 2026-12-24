const { test } = require("node:test");
const assert = require("node:assert/strict");
const { placeOrder, fillOpenOrder, cancelOpenOrder, canFill, TradeError } = require("../src/trading");

const newAccount = (cash = 100_000) => ({ cash, lockedCash: 0, realised: 0, holdings: [] });
const order = (side, qty, limitPrice = null) => ({
  symbol: "INFY",
  side,
  qty,
  type: limitPrice ? "LIMIT" : "MARKET",
  limitPrice,
});

test("a market buy spends cash and adds shares", () => {
  const account = newAccount();
  assert.deepEqual(placeOrder(account, order("BUY", 10), 1_000), { status: "FILLED", fillPrice: 1_000 });
  assert.equal(account.cash, 90_000);
  assert.deepEqual(account.holdings, [{ symbol: "INFY", qty: 10, lockedQty: 0, invested: 10_000 }]);
});

test("you can spend all your cash but not one paisa more", () => {
  placeOrder(newAccount(10_000), order("BUY", 10), 1_000);
  const account = newAccount(9_999);
  assert.throws(() => placeOrder(account, order("BUY", 10), 1_000), TradeError);
  assert.deepEqual(account, newAccount(9_999), "a refused order changes nothing");
});

test("selling part of a holding records profit on that part", () => {
  const account = newAccount();
  placeOrder(account, order("BUY", 10), 1_000);
  placeOrder(account, order("BUY", 10), 2_000); // average cost 1,500
  placeOrder(account, order("SELL", 5), 1_800);
  assert.equal(account.realised, 5 * (1_800 - 1_500));
  assert.deepEqual(account.holdings[0], { symbol: "INFY", qty: 15, lockedQty: 0, invested: 22_500 });
});

test("uneven costs leave nothing behind when everything is sold", () => {
  const account = newAccount();
  placeOrder(account, order("BUY", 1), 1_000);
  placeOrder(account, order("BUY", 2), 1_005); // average cost is not a whole number
  for (let i = 0; i < 3; i++) placeOrder(account, order("SELL", 1), 1_100);
  assert.deepEqual(account.holdings, []);
  assert.equal(account.realised, 3 * 1_100 - 3_010);
  assert.equal(account.cash, 100_000 + account.realised);
});

test("you can't sell shares you don't have", () => {
  assert.throws(() => placeOrder(newAccount(), order("SELL", 1), 1_000), /You have 0 INFY/);
});

test("a buy limit sets cash aside, then returns the difference on a better price", () => {
  const account = newAccount();
  const waiting = order("BUY", 10, 900);
  assert.equal(placeOrder(account, waiting, 1_000).status, "OPEN");
  assert.deepEqual([account.cash, account.lockedCash], [91_000, 9_000]);
  fillOpenOrder(account, waiting, 850);
  assert.deepEqual([account.cash, account.lockedCash], [91_500, 0]);
  assert.equal(account.holdings[0].invested, 8_500);
});

test("a sell limit sets shares aside so they can't be sold twice", () => {
  const account = newAccount();
  placeOrder(account, order("BUY", 10), 1_000);
  const waiting = order("SELL", 8, 1_200);
  assert.equal(placeOrder(account, waiting, 1_000).status, "OPEN");
  assert.throws(() => placeOrder(account, order("SELL", 3), 1_000), /You have 2 INFY/);
  fillOpenOrder(account, waiting, 1_250);
  assert.equal(account.realised, 8 * 250);
  assert.deepEqual(account.holdings[0], { symbol: "INFY", qty: 2, lockedQty: 0, invested: 2_000 });
});

test("cancelling gives back exactly what was set aside", () => {
  const account = newAccount();
  placeOrder(account, order("BUY", 10), 1_000);
  const before = structuredClone(account);
  for (const waiting of [order("BUY", 5, 900), order("SELL", 5, 1_500)]) {
    placeOrder(account, waiting, 1_000);
    cancelOpenOrder(account, waiting);
    assert.deepEqual(account, before);
  }
});

test("limit orders run at the asked price or better", () => {
  assert.equal(canFill(order("BUY", 1, 1_000), 1_000), true);
  assert.equal(canFill(order("BUY", 1, 1_000), 1_005), false);
  assert.equal(canFill(order("SELL", 1, 1_000), 1_000), true);
  assert.equal(canFill(order("SELL", 1, 1_000), 995), false);
});
