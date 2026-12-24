import { percent, rupees, signedRupees, tone } from "../lib/money";
import { useTrading } from "../lib/trading";

export default function Holdings() {
  const { totals, openTicket } = useTrading();
  const { holdings } = totals;
  return (
    <>
      <h1>Holdings ({holdings.length})</h1>
      {holdings.length === 0 ? (
        <p className="empty">You don’t own any shares yet. Buy some from the list.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Stock</th><th>Qty</th><th>Avg. cost</th><th>Price</th><th>Value</th><th>Profit</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {holdings.map((h) => (
                <tr key={h.symbol}>
                  <th scope="row">{h.symbol}</th>
                  <td>{h.qty}{h.lockedQty > 0 && <small> ({h.lockedQty} in orders)</small>}</td>
                  <td>{rupees(h.average)}</td>
                  <td>{rupees(h.price)}</td>
                  <td>{rupees(h.value)}</td>
                  <td className={tone(h.profit)}>{signedRupees(h.profit)} <small>{percent(h.profit, h.invested)}</small></td>
                  <td><button className="sell" aria-label={`Sell ${h.symbol}`} onClick={() => openTicket({ symbol: h.symbol, side: "SELL" })}>Sell</button></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row" colSpan="4">Total</th><td>{rupees(totals.value)}</td><td className={tone(totals.profit)}>{signedRupees(totals.profit)}</td><td /></tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}
