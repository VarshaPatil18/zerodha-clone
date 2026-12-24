import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import Brand from "../components/Brand";

const features = [
  ["Place real-style orders", "Buy or sell at the market price, or set a limit and let the order wait for it."],
  ["See how you are doing", "Prices move every few seconds, and your profit and loss moves with them."],
  ["Make mistakes for free", "You start with ₹1,00,000 of practice money and can reset it at any time."],
];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <header><Brand /><Link to={user ? "/app" : "/login"}>{user ? "Open dashboard" : "Log in"}</Link></header>
      <main>
        <h1>Learn to trade before you risk real money</h1>
        <p className="lead">MockStreet lets you practise buying and selling Indian stocks with pretend money.</p>
        <Link className="btn btn-large" to={user ? "/app" : "/signup"}>{user ? "Open dashboard" : "Start with ₹1,00,000"}</Link>
        <div className="cards">
          {features.map(([title, text]) => <section className="card" key={title}><h2>{title}</h2><p>{text}</p></section>)}
        </div>
      </main>
      <footer>Student project for learning. Prices are simulated, not real market data. Nothing here is investment advice, and no company shown is connected to MockStreet.</footer>
    </div>
  );
}
