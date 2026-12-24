// Simulated stock prices.
//
// A price is calculated from the symbol and the time alone, so nothing has to be
// stored, every server shows the same price, and restarts change nothing.
// All money in the backend is a whole number of paise, which avoids rounding errors.

const TICK_MS = 5_000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Sample starting prices, not real quotes.
const STOCKS = [
  ["INFY", "Infosys", 1555.45],
  ["TCS", "Tata Consultancy Services", 3194.8],
  ["WIPRO", "Wipro", 577.75],
  ["KPITTECH", "KPIT Technologies", 266.45],
  ["RELIANCE", "Reliance Industries", 2112.4],
  ["ONGC", "Oil and Natural Gas Corporation", 116.8],
  ["TATAPOWER", "Tata Power", 124.15],
  ["HDFCBANK", "HDFC Bank", 1522.35],
  ["SBIN", "State Bank of India", 430.2],
  ["BHARTIARTL", "Bharti Airtel", 541.15],
  ["HINDUNILVR", "Hindustan Unilever", 2417.4],
  ["ITC", "ITC", 207.9],
  ["M&M", "Mahindra & Mahindra", 779.8],
].map(([symbol, name, base]) => ({ symbol, name, base: Math.round(base * 100) }));

/** Turns text into a repeatable number from 0 up to 1 (FNV-1a hash). */
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// Slow and fast waves added together: [how far it moves, how long one wave takes].
const WAVES = [
  [0.05, 9 * DAY_MS],
  [0.008, 1.7 * DAY_MS],
  [0.008, 3 * 60 * 60 * 1000],
  [0.003, 11 * 60 * 1000],
];

// Each stock starts its waves at a different point, so they don't all move together.
const bySymbol = new Map(
  STOCKS.map((stock) => {
    const phases = WAVES.map((_, i) => hash(`${stock.symbol}:wave${i}`) * 2 * Math.PI);
    return [stock.symbol, { ...stock, phases }];
  }),
);

function priceAt(symbol, time) {
  const stock = bySymbol.get(symbol);
  if (!stock) return null;
  const tick = Math.floor(time / TICK_MS);
  let move = (hash(`${symbol}:${tick}`) - 0.5) * 0.002;
  WAVES.forEach(([size, period], i) => {
    move += size * Math.sin((2 * Math.PI * tick * TICK_MS) / period + stock.phases[i]);
  });
  return Math.round((stock.base * (1 + move)) / 5) * 5; // Indian prices move in 5 paise steps
}

function startOfDayInIndia(time) {
  return Math.floor((time + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

function quote(symbol, time = Date.now()) {
  const stock = bySymbol.get(symbol);
  if (!stock) return null;
  return {
    symbol,
    name: stock.name,
    price: priceAt(symbol, time),
    open: priceAt(symbol, startOfDayInIndia(time)),
  };
}

const allQuotes = (time = Date.now()) => STOCKS.map((stock) => quote(stock.symbol, time));

/** One price a minute for the last hour, oldest first. */
function history(symbol, time = Date.now()) {
  if (!bySymbol.has(symbol)) return null;
  return Array.from({ length: 61 }, (_, i) => {
    const at = time - (60 - i) * 60_000;
    return { time: at, price: priceAt(symbol, at) };
  });
}

/**
 * Finds the first acceptable price after `since`, looking once a minute and then at `now`.
 * Old prices can be calculated again, so orders don't miss a price while nobody is watching.
 */
function firstPrice(symbol, since, now, isAcceptable) {
  for (let time = since + 60_000; time < now; time += 60_000) {
    const price = priceAt(symbol, time);
    if (isAcceptable(price)) return { time, price };
  }
  const price = priceAt(symbol, now);
  return isAcceptable(price) ? { time: now, price } : null;
}

module.exports = { TICK_MS, STOCKS, priceAt, quote, allQuotes, history, firstPrice, startOfDayInIndia };
