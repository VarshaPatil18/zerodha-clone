import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import Brand from "../components/Brand";

export default function AuthPage({ mode }) {
  const signup = mode === "signup";
  const { enter } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await enter(`/auth/${mode}`, Object.fromEntries(new FormData(event.currentTarget)));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <Brand />
      <form className="card" onSubmit={submit}>
        <h1>{signup ? "Create your account" : "Log in"}</h1>
        {signup && <p>You start with ₹1,00,000 of practice money. No real money is involved.</p>}
        {signup && <label>Name<input name="name" autoComplete="name" maxLength="60" required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>
          Password
          <input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : undefined} required />
          {signup && <small>At least 8 characters. Don’t reuse a password from another site.</small>}
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Log in"}</button>
      </form>
      <p>{signup ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New here? <Link to="/signup">Create an account</Link></>}</p>
    </main>
  );
}
