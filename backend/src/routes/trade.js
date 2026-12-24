const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const { STARTING_CASH } = require("../config");
const { Account, Order } = require("../models");
const { STOCKS, allQuotes, history } = require("../market");
const { requireLogin } = require("../auth");
const orders = require("../orders");

const orderBody = z
  .object({
    symbol: z.enum(STOCKS.map((s) => s.symbol), "Unknown stock"),
    side: z.enum(["BUY", "SELL"]),
    type: z.enum(["MARKET", "LIMIT"]),
    qty: z.int("Quantity must be a whole number").min(1, "Quantity must be at least 1").max(100_000, "Quantity is too large"),
    limitPrice: z
      .int()
      .min(5, "Enter a limit price")
      .max(10_000_000, "Limit price is too high")
      .multipleOf(5, "Limit price must be in steps of ₹0.05")
      .nullish(),
  })
  .refine((o) => o.type === "MARKET" || o.limitPrice, "Enter a limit price")
  .transform((o) => (o.type === "MARKET" ? { ...o, limitPrice: null } : o));

const publicOrder = (o) => ({
  id: o._id,
  symbol: o.symbol,
  side: o.side,
  type: o.type,
  qty: o.qty,
  limitPrice: o.limitPrice,
  fillPrice: o.fillPrice,
  status: o.status,
  createdAt: o.createdAt,
});

const router = express.Router();

router.get("/market", (req, res) => res.json(allQuotes()));

router.get("/market/:symbol/history", (req, res) => {
  const points = history(req.params.symbol);
  if (!points) return res.status(404).json({ error: "Unknown stock" });
  res.json(points);
});

/** Everything the dashboard shows, in one request. */
router.get("/portfolio", requireLogin, async (req, res) => {
  await orders.settleOpenOrders(req.userId);
  const user = req.userId;
  const [account, waiting, finished] = await Promise.all([
    Account.findOne({ user }).lean(),
    Order.find({ user, status: "OPEN" }).lean(), // always all of them, so each can be cancelled
    Order.find({ user, status: { $ne: "OPEN" } }).sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  if (!account) return res.status(401).json({ error: "Please log in" });
  res.json({
    startingCash: STARTING_CASH,
    cash: account.cash,
    lockedCash: account.lockedCash,
    realised: account.realised,
    holdings: account.holdings,
    orders: [...waiting, ...finished].sort((a, b) => b.createdAt - a.createdAt).map(publicOrder),
  });
});

router.post("/orders", requireLogin, async (req, res) => {
  const order = await orders.placeOrder(req.userId, orderBody.parse(req.body));
  res.status(201).json(publicOrder(order));
});

router.delete("/orders/:id", requireLogin, async (req, res) => {
  const order = mongoose.isValidObjectId(req.params.id) && (await orders.cancelOrder(req.userId, req.params.id));
  if (!order) return res.status(404).json({ error: "This order is no longer waiting" });
  res.json(publicOrder(order));
});

router.post("/portfolio/reset", requireLogin, async (req, res) => {
  await orders.resetAccount(req.userId, STARTING_CASH);
  res.status(204).end();
});

module.exports = router;
