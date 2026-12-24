import { useAuth } from "../lib/auth";
import { percent, rupees, signedRupees, tone } from "../lib/money";
import { useTrading } from "../lib/trading";

export default function Summary() {
  const { user } = useAuth();
  const { portfolio, totals } = useTrading();
  const overall = totals.total - portfolio.startingCash;
  return (
    <>
      <h1>Hi, {user.name}</h1>
      <section className="hero-number">
        <p>Total value</p>
        <strong>{rupees(totals.total)}</strong>
        <span className={tone(overall)}>{signedRupees(overall)} ({percent(overall, portfolio.startingCash)}) since you started</span>
      </section>
      <div className="cards">
        <Card label="Cash available" value={rupees(portfolio.cash)} note={portfolio.lockedCash ? `${rupees(portfolio.lockedCash)} set aside for orders` : "Ready to use"} />
        <Card label={`Holdings (${totals.holdings.length})`} value={rupees(totals.value)} note={`Invested ${rupees(totals.invested)}`} />
        <Card label="Profit on holdings" value={signedRupees(totals.profit)} tone={tone(totals.profit)} note={percent(totals.profit, totals.invested)} />
        <Card label="Profit from sales" value={signedRupees(portfolio.realised)} tone={tone(portfolio.realised)} note="From shares already sold" />
      </div>
      {portfolio.orders.length === 0 && <p className="empty">Pick a stock from the list and choose Buy to place your first order.</p>}
    </>
  );
}

function Card({ label, value, note, tone: colour = "" }) {
  return (
    <section className="card">
      <p>{label}</p>
      <strong className={colour}>{value}</strong>
      <small>{note}</small>
    </section>
  );
}
