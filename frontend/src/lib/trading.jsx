import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth";
import { valuePortfolio } from "./portfolio";
import OrderWindow from "../components/OrderWindow";

const REFRESH_MS = 5000;
const TradingContext = createContext(null);
export const useTrading = () => useContext(TradingContext);

/** Loads prices and the portfolio, keeps them fresh, and opens the order window. */
export function TradingProvider({ children }) {
  const { expire } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState(null); // { symbol, side }

  const requests = useRef({ sent: 0, shown: 0 });

  const refresh = useCallback(async () => {
    const number = ++requests.current.sent;
    try {
      const [market, portfolio] = await Promise.all([api("/market"), api("/portfolio")]);
      if (number < requests.current.shown) return; // a newer answer is already on screen
      requests.current.shown = number;
      setData({ market, portfolio });
      setError("");
    } catch (e) {
      if (e.status === 401) expire();
      else setError(e.message);
    }
  }, [expire]);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => !document.hidden && refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const value = useMemo(
    () => data && { ...data, totals: valuePortfolio(data.portfolio, data.market), refresh, openTicket: setTicket },
    [data, refresh],
  );

  if (!value) {
    return (
      <div className="centered" role="status">
        <p>{error || "Loading your portfolio…"}</p>
        {error && <button className="btn" onClick={refresh}>Try again</button>}
      </div>
    );
  }
  return (
    <TradingContext.Provider value={value}>
      {error && <p className="banner" role="alert">{error} Showing the last prices we have.</p>}
      {children}
      {ticket && <OrderWindow key={ticket.symbol + ticket.side} {...ticket} onClose={() => setTicket(null)} />}
    </TradingContext.Provider>
  );
}
