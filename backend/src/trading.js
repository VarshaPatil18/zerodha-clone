// The rules of trading. No database or web code here, so each rule is easy to test.
//
// An account looks like this (money in paise):
//   cash        money free to spend
//   lockedCash  money set aside for waiting BUY limit orders
//   realised    profit or loss from shares already sold
//   holdings    [{ symbol, qty, lockedQty, invested }]
//               lockedQty = shares set aside for waiting SELL limit orders
//               invested  = what the shares still held cost in total

class TradeError extends Error {}

const findHolding = (account, symbol) => account.holdings.find((h) => h.symbol === symbol);

/** A limit order runs when the market is at the asked price or better. */
function canFill(order, marketPrice) {
  if (order.type === "MARKET") return true;
  return order.side === "BUY" ? marketPrice <= order.limitPrice : marketPrice >= order.limitPrice;
}

function addShares(account, symbol, qty, cost) {
  const holding = findHolding(account, symbol);
  if (holding) {
    holding.qty += qty;
    holding.invested += cost;
  } else {
    account.holdings.push({ symbol, qty, lockedQty: 0, invested: cost });
  }
}

function removeShares(account, symbol, qty, proceeds) {
  const holding = findHolding(account, symbol);
  // The shares sold take their fair part of the cost. Selling everything takes all of it.
  const cost = qty === holding.qty ? holding.invested : Math.round((holding.invested * qty) / holding.qty);
  holding.qty -= qty;
  holding.invested -= cost;
  account.realised += proceeds - cost;
  if (holding.qty === 0) account.holdings.splice(account.holdings.indexOf(holding), 1);
}

/** Checks a new order and changes the account. Returns FILLED or OPEN. */
function placeOrder(account, order, marketPrice) {
  const { symbol, side, qty } = order;
  const fillsNow = canFill(order, marketPrice);
  const unitPrice = fillsNow ? marketPrice : order.limitPrice;
  const value = qty * unitPrice;

  if (side === "BUY") {
    if (value > account.cash) throw new TradeError("Not enough cash for this order");
    account.cash -= value;
    if (fillsNow) addShares(account, symbol, qty, value);
    else account.lockedCash += value;
  } else {
    const holding = findHolding(account, symbol);
    const free = holding ? holding.qty - holding.lockedQty : 0;
    if (qty > free) throw new TradeError(`You have ${free} ${symbol} available to sell`);
    if (fillsNow) {
      account.cash += value;
      removeShares(account, symbol, qty, value);
    } else {
      holding.lockedQty += qty;
    }
  }
  return fillsNow ? { status: "FILLED", fillPrice: marketPrice } : { status: "OPEN", fillPrice: null };
}

/** Runs a waiting limit order at the market price. */
function fillOpenOrder(account, order, marketPrice) {
  release(account, order);
  const value = order.qty * marketPrice;
  if (order.side === "BUY") {
    account.cash -= value; // never more than was set aside, because marketPrice <= limitPrice
    addShares(account, order.symbol, order.qty, value);
  } else {
    account.cash += value;
    removeShares(account, order.symbol, order.qty, value);
  }
}

/** Gives back the cash or shares a waiting order set aside. */
function release(account, order) {
  if (order.side === "BUY") {
    account.lockedCash -= order.qty * order.limitPrice;
    account.cash += order.qty * order.limitPrice;
  } else {
    findHolding(account, order.symbol).lockedQty -= order.qty;
  }
}

module.exports = { TradeError, canFill, placeOrder, fillOpenOrder, cancelOpenOrder: release };
