import { useState } from "react";
import { percent, rupees, tone } from "../lib/money";
import { useTrading } from "../lib/trading";

export default function WatchList() {
  const { market, openTicket } = useTrading();
  const [search, setSearch] = useState("");
  const text = search.trim().toLowerCase();
  const found = market.filter((s) => `${s.symbol} ${s.name}`.toLowerCase().includes(text));

  return (
    <aside className="watchlist" aria-label="Watchlist">
      <div className="search">
        <input type="search" aria-label="Search stocks" placeholder="Search stocks, e.g. INFY" value={search} onChange={(e) => setSearch(e.target.value)} />
        <span>{found.length} / {market.length}</span>
      </div>
      <ul>
        {found.map((stock) => {
          const change = stock.price - stock.open;
          return (
            <li key={stock.symbol}>
              <div>
                <strong className={tone(change)}>{stock.symbol}</strong>
                <small>{stock.name}</small>
              </div>
              <div className="quote">
                <span className={tone(change)}>{rupees(stock.price)}</span>
                <small>{percent(change, stock.open)}</small>
              </div>
              <div className="actions">
                <button className="buy" aria-label={`Buy ${stock.symbol}`} onClick={() => openTicket({ symbol: stock.symbol, side: "BUY" })}>Buy</button>
                <button className="sell" aria-label={`Sell ${stock.symbol}`} onClick={() => openTicket({ symbol: stock.symbol, side: "SELL" })}>Sell</button>
              </div>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="empty">No stock matches “{search}”.</p>}
    </aside>
  );
}
