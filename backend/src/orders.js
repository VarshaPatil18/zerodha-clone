// Saves trades. The account and the order change together inside a transaction:
// either both are saved or neither is. If two orders touch one account at the same
// moment, MongoDB makes one of them start again with fresh numbers, so the same
// money can't be spent twice.
const mongoose = require("mongoose");
const { Account, Order } = require("./models");
const { priceAt, firstPrice } = require("./market");
const trading = require("./trading");

const MAX_WAITING = 50;
const RECHECK_MS = 60 * 60 * 1000;

async function changeAccount(userId, work) {
  return mongoose.connection.transaction(async (session) => {
    const account = await Account.findOne({ user: userId }).session(session).orFail();
    const result = await work(account, session);
    await account.save({ session });
    return result;
  });
}

function placeOrder(userId, request) {
  return changeAccount(userId, async (account, session) => {
    const outcome = trading.placeOrder(account, request, priceAt(request.symbol, Date.now()));
    if (outcome.status === "OPEN") {
      const waiting = await Order.countDocuments({ user: userId, status: "OPEN" }).session(session);
      if (waiting >= MAX_WAITING) {
        throw new trading.TradeError(`You already have ${MAX_WAITING} orders waiting. Cancel one first.`);
      }
    }
    const [order] = await Order.create([{ ...request, ...outcome, user: userId }], { session });
    return order;
  });
}

/** Runs waiting limit orders whose price has been reached, including while the user was away. */
async function settleOpenOrders(userId) {
  const now = Date.now();
  const since = (order) => (order.checkedAt ?? order.createdAt).getTime();
  const findFill = (order) => firstPrice(order.symbol, since(order), now, (price) => trading.canFill(order, price));

  const waiting = await Order.find({ user: userId, status: "OPEN" });
  if (!waiting.some(findFill)) {
    // Remember how far we looked, so the next check is short. Saving this rarely is enough.
    const stale = waiting.filter((order) => now - since(order) > RECHECK_MS).map((order) => order._id);
    if (stale.length) await Order.updateMany({ _id: { $in: stale }, status: "OPEN" }, { checkedAt: now });
    return;
  }

  await changeAccount(userId, async (account, session) => {
    const open = await Order.find({ user: userId, status: "OPEN" }).session(session);
    const fills = open.map((order) => ({ order, fill: findFill(order) })).filter(({ fill }) => fill);
    fills.sort((a, b) => a.fill.time - b.fill.time);
    for (const { order, fill } of fills) {
      trading.fillOpenOrder(account, order, fill.price);
      order.status = "FILLED";
      order.fillPrice = fill.price;
      await order.save({ session });
    }
  });
}

/** Returns the cancelled order, or null if it is not this user's waiting order. */
function cancelOrder(userId, orderId) {
  return changeAccount(userId, async (account, session) => {
    const order = await Order.findOne({ _id: orderId, user: userId, status: "OPEN" }).session(session);
    if (!order) return null;
    trading.cancelOpenOrder(account, order);
    order.status = "CANCELLED";
    await order.save({ session });
    return order;
  });
}

function resetAccount(userId, startingCash) {
  return changeAccount(userId, async (account, session) => {
    await Order.deleteMany({ user: userId }).session(session);
    account.set({ cash: startingCash, lockedCash: 0, realised: 0, holdings: [] });
  });
}

module.exports = { placeOrder, settleOpenOrders, cancelOrder, resetAccount };
