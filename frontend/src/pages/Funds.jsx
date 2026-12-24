import { useState } from "react";
import { api } from "../lib/api";
import { rupees, signedRupees } from "../lib/money";
import { useTrading } from "../lib/trading";

export default function Funds() {
  const { portfolio, totals, refresh } = useTrading();
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");

  async function reset() {
    try {
      await api("/portfolio/reset", { method: "POST" });
      await refresh();
      setMessage("Your account has been reset.");
    } catch (e) {
      setMessage(e.message);
    }
    setAsking(false);
  }

  const rows = [
    ["Practice money you started with", rupees(portfolio.startingCash)],
    ["Cash available", rupees(portfolio.cash)],
    ["Set aside for waiting orders", rupees(portfolio.lockedCash)],
    ["Invested in holdings", rupees(totals.invested)],
    ["Profit from sales", signedRupees(portfolio.realised)],
  ];
  return (
    <>
      <h1>Funds</h1>
      <dl className="funds">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <h2>Start again</h2>
      <p>This deletes your orders and holdings and gives you {rupees(portfolio.startingCash)} of practice money.</p>
      {asking ? (
        <p>
          <strong>Delete everything and start again?</strong>{" "}
          <button className="btn btn-sell" onClick={reset}>Yes, reset</button>{" "}
          <button className="btn btn-grey" onClick={() => setAsking(false)}>Keep my account</button>
        </p>
      ) : (
        <button className="btn btn-grey" onClick={() => { setAsking(true); setMessage(""); }}>Reset account</button>
      )}
      <p role="status">{message}</p>
    </>
  );
}
