import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../lib/auth";
import Brand from "./Brand";

const links = [
  ["/app", "Dashboard"],
  ["/app/orders", "Orders"],
  ["/app/holdings", "Holdings"],
  ["/app/funds", "Funds"],
];

export default function TopBar() {
  const { user, logout } = useAuth();
  const [error, setError] = useState("");
  return (
    <header className="topbar">
      <Brand to="/app" />
      <nav aria-label="Main">
        {links.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === "/app"}>{label}</NavLink>
        ))}
      </nav>
      <div className="profile">
        <span className="username">{user.name}</span>
        <button className="link" onClick={() => logout().catch((e) => setError(e.message))}>Log out</button>
        {error && <span role="alert" className="down">{error}</span>}
      </div>
    </header>
  );
}
