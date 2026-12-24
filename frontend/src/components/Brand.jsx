import { Link } from "react-router-dom";

export default function Brand({ to = "/" }) {
  return (
    <Link className="brand" to={to}>
      <img src="/logo.svg" alt="" width="28" height="28" />
      MockStreet
    </Link>
  );
}
