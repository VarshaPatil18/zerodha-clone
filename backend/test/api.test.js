const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const { createApp } = require("../src/app");
const { connect } = require("../src/db");
const { Account, Order } = require("../src/models");
const { STARTING_CASH } = require("../src/config");
const { priceAt } = require("../src/market");

process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-tests";
let mongo;
let app;
let people = 0;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connect(mongo.getUri("test"));
  app = createApp({ maxAttempts: 1000 });
});
after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

async function newTrader() {
  const agent = request.agent(app);
  const email = `trader${++people}@example.com`;
  await agent.post("/api/auth/signup").send({ name: "Asha", email, password: "correct horse" }).expect(201);
  return { agent, email };
}
const buy = (extra) => ({ symbol: "ITC", side: "BUY", type: "MARKET", qty: 10, ...extra });
const portfolio = async (agent) => (await agent.get("/api/portfolio").expect(200)).body;

test("signup, logout and login", async () => {
  const { agent, email } = await newTrader();
  assert.deepEqual((await agent.get("/api/auth/me").expect(200)).body, { name: "Asha", email });
  await agent.post("/api/auth/logout").expect(204);
  await agent.get("/api/auth/me").expect(401);
  const login = await agent.post("/api/auth/login").send({ email: email.toUpperCase(), password: "correct horse" }).expect(200);
  assert.match(login.headers["set-cookie"][0], /HttpOnly/);
  assert.match(login.headers["set-cookie"][0], /SameSite=Lax/);
  assert.equal(JSON.stringify(login.body).includes("password"), false);
});

test("wrong password and unknown email look the same", async () => {
  const { email } = await newTrader();
  const wrong = await request(app).post("/api/auth/login").send({ email, password: "nope nope" }).expect(401);
  const unknown = await request(app).post("/api/auth/login").send({ email: "x@example.com", password: "nope nope" }).expect(401);
  assert.deepEqual(wrong.body, unknown.body);
});

test("bad signups are refused", async () => {
  const { email } = await newTrader();
  const post = (body) => request(app).post("/api/auth/signup").send(body);
  await post({ name: "B", email, password: "long enough" }).expect(409);
  await post({ name: "B", email: "b@example.com", password: "short" }).expect(400);
  await post({ name: "B", email: { $gt: "" }, password: "long enough" }).expect(400);
});

test("private pages need a real session", async () => {
  await request(app).get("/api/portfolio").expect(401);
  await request(app).post("/api/orders").send(buy()).expect(401);
  await request(app).get("/api/portfolio").set("Cookie", "session=made-up").expect(401);
});

test("buy then sell updates cash, holdings and orders", async () => {
  const { agent } = await newTrader();
  const bought = (await agent.post("/api/orders").send(buy()).expect(201)).body;
  assert.equal(bought.status, "FILLED");
  let mine = await portfolio(agent);
  assert.equal(mine.cash, STARTING_CASH - 10 * bought.fillPrice);
  assert.equal(mine.holdings[0].qty, 10);

  const sold = (await agent.post("/api/orders").send(buy({ side: "SELL" })).expect(201)).body;
  mine = await portfolio(agent);
  assert.deepEqual(mine.holdings, []);
  assert.equal(mine.realised, 10 * (sold.fillPrice - bought.fillPrice));
  assert.equal(mine.cash, STARTING_CASH + mine.realised);
  assert.equal(mine.orders.length, 2);
});

test("the browser can't choose its own market price", async () => {
  const { agent } = await newTrader();
  const order = (await agent.post("/api/orders").send(buy({ limitPrice: 5, fillPrice: 5, price: 5 })).expect(201)).body;
  assert.ok(order.fillPrice > 10_000);
});

test("invalid orders are refused and change nothing", async () => {
  const { agent } = await newTrader();
  const bad = [
    { qty: 0 }, { qty: -5 }, { qty: 1.5 }, { qty: "10" }, { symbol: "NOPE" }, { side: "HOLD" },
    { type: "LIMIT" }, { type: "LIMIT", limitPrice: 7 }, { symbol: "TCS", qty: 1000 }, { side: "SELL" },
  ];
  for (const change of bad) {
    const res = await agent.post("/api/orders").send(buy(change));
    assert.equal(res.status, 400, JSON.stringify(change));
    assert.ok(res.body.error);
  }
  const mine = await portfolio(agent);
  assert.equal(mine.cash, STARTING_CASH);
  assert.equal(mine.orders.length, 0);
});

test("ten orders at once can't spend the same money twice", async () => {
  const { agent } = await newTrader();
  // Each order costs roughly a third of the account, so only some can succeed.
  const results = await Promise.all(Array.from({ length: 10 }, () => agent.post("/api/orders").send(buy({ symbol: "TCS", qty: 10 }))));
  const filled = results.filter((r) => r.status === 201);
  assert.ok(filled.length >= 1 && filled.length <= 3, `${filled.length} filled`);
  assert.ok(results.every((r) => [201, 400].includes(r.status)));
  const mine = await portfolio(agent);
  assert.equal(mine.orders.length, filled.length);
  assert.equal(mine.cash, STARTING_CASH - filled.reduce((sum, r) => sum + 10 * r.body.fillPrice, 0));
  assert.ok(mine.cash >= 0);
});

test("a waiting limit order can be cancelled once, by its owner only", async () => {
  const { agent } = await newTrader();
  const { agent: stranger } = await newTrader();
  const order = (await agent.post("/api/orders").send(buy({ type: "LIMIT", limitPrice: 10_000 })).expect(201)).body;
  assert.equal(order.status, "OPEN");
  assert.equal((await portfolio(agent)).lockedCash, 100_000);
  await stranger.delete(`/api/orders/${order.id}`).expect(404);
  await agent.delete("/api/orders/not-an-id").expect(404);
  await agent.delete(`/api/orders/${order.id}`).expect(200);
  await agent.delete(`/api/orders/${order.id}`).expect(404);
  const mine = await portfolio(agent);
  assert.deepEqual([mine.cash, mine.lockedCash], [STARTING_CASH, 0]);
});

test("a waiting limit order runs once when its price is reached", async () => {
  const { agent } = await newTrader();
  const { id } = (await agent.post("/api/orders").send(buy({ type: "LIMIT", limitPrice: 10_000 })).expect(201)).body;
  // Prices can't be moved in a test, so raise the limit above the market instead.
  const saved = await Order.findByIdAndUpdate(id, { limitPrice: 30_000 });
  await Account.updateOne({ user: saved.user }, { cash: STARTING_CASH - 300_000, lockedCash: 300_000 });

  await Promise.all([portfolio(agent), portfolio(agent), portfolio(agent)]);
  const mine = await portfolio(agent);
  assert.equal(mine.orders[0].status, "FILLED");
  assert.equal(mine.holdings[0].qty, 10);
  assert.equal(mine.lockedCash, 0);
  assert.equal(mine.cash, STARTING_CASH - 10 * mine.orders[0].fillPrice);
});

test("reset starts again without touching anyone else", async () => {
  const { agent } = await newTrader();
  const { agent: other } = await newTrader();
  await agent.post("/api/orders").send(buy()).expect(201);
  await other.post("/api/orders").send(buy()).expect(201);
  await agent.post("/api/portfolio/reset").expect(204);
  const mine = await portfolio(agent);
  assert.deepEqual([mine.cash, mine.holdings.length, mine.orders.length], [STARTING_CASH, 0, 0]);
  assert.equal((await portfolio(other)).orders.length, 1);
});

test("too many login attempts are slowed down", async () => {
  const strict = createApp({ maxAttempts: 2 });
  const attempt = () => request(strict).post("/api/auth/login").send({ email: "x@example.com", password: "wrong" });
  await attempt().expect(401);
  await attempt().expect(401);
  await attempt().expect(429);
});

test("unknown addresses and broken JSON give clear errors", async () => {
  await request(app).get("/api/nope").expect(404);
  await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{oops").expect(400);
});

test("a limit order runs even if its price was reached while nobody was looking", async () => {
  const { agent } = await newTrader();
  const { id } = (await agent.post("/api/orders").send(buy({ type: "LIMIT", limitPrice: 10_000 })).expect(201)).body;
  // Pretend the order was placed three days ago, with a limit the price passed since then but not now.
  const now = Date.now();
  const placed = now - 3 * 24 * 60 * 60 * 1000;
  let lowest = Infinity;
  for (let at = placed + 60_000; at < now; at += 60_000) lowest = Math.min(lowest, priceAt("ITC", at));
  const limitPrice = lowest + 5;
  const saved = await Order.findByIdAndUpdate(id, { limitPrice, createdAt: new Date(placed), checkedAt: new Date(placed) }, { timestamps: false, overwriteImmutable: true });
  await Account.updateOne({ user: saved.user }, { cash: STARTING_CASH - 10 * limitPrice, lockedCash: 10 * limitPrice });
  assert.ok(priceAt("ITC", now) > limitPrice, "the price has moved away again");

  const mine = await portfolio(agent);
  assert.equal(mine.orders[0].status, "FILLED");
  assert.ok(mine.orders[0].fillPrice <= limitPrice);
  assert.deepEqual([mine.lockedCash, mine.cash], [0, STARTING_CASH - 10 * mine.orders[0].fillPrice]);
});

test("a waiting order stays visible however many orders follow it", async () => {
  const { agent } = await newTrader();
  const waiting = (await agent.post("/api/orders").send(buy({ qty: 1, type: "LIMIT", limitPrice: 10_000 })).expect(201)).body;
  const { user } = await Order.findById(waiting.id);
  await Order.insertMany(Array.from({ length: 120 }, () => ({ user, symbol: "ITC", side: "BUY", type: "MARKET", qty: 1, fillPrice: 20_000, status: "FILLED" })));
  const { orders } = await portfolio(agent);
  assert.ok(orders.some((o) => o.id === waiting.id));
  assert.equal(orders.length, 101);
});

test("one account can't pile up endless waiting orders", async () => {
  const { agent } = await newTrader();
  const wait = () => agent.post("/api/orders").send(buy({ qty: 1, type: "LIMIT", limitPrice: 5 }));
  const { user } = await Order.findById((await wait().expect(201)).body.id);
  await Order.insertMany(Array.from({ length: 49 }, () => ({ user, symbol: "ITC", side: "BUY", type: "LIMIT", qty: 1, limitPrice: 5, status: "OPEN" })));
  const res = await wait().expect(400);
  assert.match(res.body.error, /50 orders waiting/);
  await agent.post("/api/orders").send(buy({ qty: 1 })).expect(201); // buying now still works
});

test("logging in successfully doesn't use up attempts", async () => {
  const { email } = await newTrader();
  const strict = createApp({ maxAttempts: 2 });
  for (let i = 0; i < 4; i++) {
    await request(strict).post("/api/auth/login").send({ email, password: "correct horse" }).expect(200);
  }
});

test("error messages never show validation jargon", async () => {
  const res = await request(app).post("/api/auth/signup").expect(400);
  assert.equal(res.body.error, "Invalid request");
});

test("buying more, selling part and selling the rest keeps every paisa", async () => {
  const { agent } = await newTrader();
  for (const [side, qty] of [["BUY", 7], ["BUY", 3], ["SELL", 4], ["BUY", 1], ["SELL", 6], ["SELL", 1]]) {
    await agent.post("/api/orders").send(buy({ side, qty })).expect(201);
  }
  const mine = await portfolio(agent);
  const flow = mine.orders.reduce((sum, o) => sum + (o.side === "SELL" ? 1 : -1) * o.qty * o.fillPrice, 0);
  assert.deepEqual(mine.holdings, []);
  assert.equal(mine.cash, STARTING_CASH + flow);
  assert.equal(mine.realised, flow);
});

test("shares promised to a waiting sale can't be sold twice, and resets clear them", async () => {
  const { agent } = await newTrader();
  await agent.post("/api/orders").send(buy()).expect(201);
  await agent.post("/api/orders").send(buy({ side: "SELL", qty: 6, type: "LIMIT", limitPrice: 1_000_000 })).expect(201);
  await agent.post("/api/orders").send(buy({ side: "SELL", qty: 5 })).expect(400);
  await agent.post("/api/orders").send(buy({ side: "SELL", qty: 4 })).expect(201);
  assert.deepEqual((await portfolio(agent)).holdings.map((h) => [h.qty, h.lockedQty]), [[6, 6]]);
  await Promise.all([agent.post("/api/portfolio/reset").expect(204), agent.post("/api/portfolio/reset").expect(204)]);
  const mine = await portfolio(agent);
  assert.deepEqual([mine.cash, mine.lockedCash, mine.holdings, mine.orders], [STARTING_CASH, 0, [], []]);
});
