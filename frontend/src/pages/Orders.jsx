import { useState } from "react";
import { api } from "../lib/api";
import { rupees } from "../lib/money";
import { useTrading } from "../lib/trading";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const statusText = { OPEN: "Waiting", FILLED: "Complete", CANCELLED: "Cancelled" };

export default function Orders() {
  const { portfolio, refresh } = useTrading();
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(null);

  async function cancel(id) {
    setCancelling(id);
    setError("");
    try {
      await api(`/orders/${id}`, { method: "DELETE" });
    } catch (e) {
      setError(e.message);
    }
    await refresh();
    setCancelling(null);
  }

  return (
    <>
      <h1>Orders</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {portfolio.orders.length === 0 ? (
        <p className="empty">You haven’t placed any orders yet.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Stock</th><th>Side</th><th>Status</th><th>Type</th><th>Qty</th><th>Price</th><th>Time</th></tr>
            </thead>
            <tbody>
              {portfolio.orders.map((o) => (
                <tr key={o.id}>
                  <th scope="row">{o.symbol}</th>
                  <td><span className={`tag ${o.side === "BUY" ? "tag-buy" : "tag-sell"}`}>{o.side === "BUY" ? "Buy" : "Sell"}</span></td>
                  <td>
                    {statusText[o.status]}
                    {o.status === "OPEN" && <button className="link" disabled={cancelling === o.id} aria-label={`Cancel ${o.symbol} order`} onClick={() => cancel(o.id)}>Cancel</button>}
                  </td>
                  <td>{o.type === "MARKET" ? "Market" : `Limit ${rupees(o.limitPrice)}`}</td>
                  <td>{o.qty}</td>
                  <td>{o.fillPrice ? rupees(o.fillPrice) : "–"}</td>
                  <td>{when.format(new Date(o.createdAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
