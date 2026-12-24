import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { rupees, toPaise } from "../lib/money";
import { useTrading } from "../lib/trading";
import PriceChart from "./PriceChart";

export default function OrderWindow({ symbol, side, onClose }) {
  const { market, portfolio, refresh } = useTrading();
  const stock = market.find((s) => s.symbol === symbol);
  const holding = portfolio.holdings.find((h) => h.symbol === symbol);
  const canSell = holding ? holding.qty - holding.lockedQty : 0;

  const dialog = useRef(null);
  const qtyInput = useRef(null);
  const sending = useRef(false); // stops fast repeated clicks from placing the order twice
  const [type, setType] = useState("MARKET");
  const [qtyText, setQtyText] = useState("1");
  const [priceText, setPriceText] = useState((stock.price / 100).toFixed(2));
  const [state, setState] = useState({ busy: false, error: "", done: null });

  useEffect(() => {
    dialog.current.showModal(); // keeps keyboard focus inside, and Escape closes it
    qtyInput.current.select();
  }, []);

  const buying = side === "BUY";
  const qty = /^\d+$/.test(qtyText) ? Number(qtyText) : 0;
  const limitPrice = type === "LIMIT" ? toPaise(priceText) : null;
  const value = qty * (limitPrice ?? stock.price);

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    if (qty < 1) return setState({ busy: false, error: "Enter a whole number of shares.", done: null });
    if (type === "LIMIT" && !limitPrice) return setState({ busy: false, error: "Enter a price such as 1555.45.", done: null });
    sending.current = true;
    setState({ busy: true, error: "", done: null });
    try {
      const done = await api("/orders", { method: "POST", body: { symbol, side, type, qty, limitPrice } });
      setState({ busy: false, error: "", done });
      refresh();
    } catch (e) {
      setState({ busy: false, error: e.message, done: null });
    } finally {
      sending.current = false;
    }
  }

  return (
    <dialog ref={dialog} className="ticket" onClose={onClose} aria-labelledby="ticket-title">
      <header className={buying ? "is-buy" : "is-sell"}>
        <h2 id="ticket-title">{buying ? "Buy" : "Sell"} {symbol}</h2>
        <p>{stock.name} · {rupees(stock.price)}</p>
      </header>

      {state.done ? (
        <div className="ticket-body" role="status">
          <h3>{state.done.status === "FILLED" ? "Order complete" : "Order waiting"}</h3>
          <p>
            {state.done.status === "FILLED"
              ? `${buying ? "Bought" : "Sold"} ${state.done.qty} ${symbol} at ${rupees(state.done.fillPrice)} each.`
              : `This will run when ${symbol} reaches ${rupees(state.done.limitPrice)}. You can cancel it on the Orders page.`}
          </p>
          <div className="ticket-actions"><button className="btn" autoFocus onClick={() => dialog.current.close()}>Done</button></div>
        </div>
      ) : (
        <form className="ticket-body" onSubmit={submit} noValidate>
          <PriceChart symbol={symbol} />
          <fieldset className="switch">
            <legend className="sr-only">Order type</legend>
            {[["MARKET", "Market"], ["LIMIT", "Limit"]].map(([id, label]) => (
              <label key={id}><input type="radio" name="type" checked={type === id} onChange={() => setType(id)} />{label}</label>
            ))}
          </fieldset>
          <div className="fields">
            <label>Quantity<input ref={qtyInput} inputMode="numeric" maxLength="6" value={qtyText} onChange={(e) => setQtyText(e.target.value)} /></label>
            <label>Price (₹)<input inputMode="decimal" disabled={type === "MARKET"} value={type === "MARKET" ? "Market price" : priceText} onChange={(e) => setPriceText(e.target.value)} /></label>
          </div>
          <p className="hint">
            {buying ? "Cost" : "You receive"} about <strong>{rupees(value)}</strong>.{" "}
            {buying ? `Cash available: ${rupees(portfolio.cash)}` : `Available to sell: ${canSell}`}
          </p>
          {state.error && <p className="error" role="alert">{state.error}</p>}
          <div className="ticket-actions">
            <button type="button" className="btn btn-grey" onClick={() => dialog.current.close()}>Cancel</button>
            <button className={`btn ${buying ? "" : "btn-sell"}`} disabled={state.busy}>{state.busy ? "Placing…" : buying ? "Buy" : "Sell"}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
