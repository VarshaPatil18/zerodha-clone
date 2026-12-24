/** Adds live prices to the holdings and works out the totals. */
export function valuePortfolio(portfolio, market) {
  const prices = new Map(market.map((stock) => [stock.symbol, stock]));
  const holdings = portfolio.holdings.map((h) => {
    const stock = prices.get(h.symbol);
    const value = h.qty * stock.price;
    return { ...h, price: stock.price, value, profit: value - h.invested, average: h.invested / h.qty };
  });
  const sum = (key) => holdings.reduce((total, h) => total + h[key], 0);
  const value = sum("value");
  return {
    holdings,
    value,
    invested: sum("invested"),
    profit: sum("profit"),
    total: portfolio.cash + portfolio.lockedCash + value,
  };
}
