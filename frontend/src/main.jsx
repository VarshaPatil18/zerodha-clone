import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import Landing from "./pages/Landing";
import AuthPage from "./pages/AuthPage";
import NotFound from "./pages/NotFound";
import ErrorBoundary from "./components/ErrorBoundary";
import "./index.css";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const loading = <p className="centered">Loading…</p>;

function CheckingLogin() {
  const { problem, check } = useAuth();
  if (!problem) return loading;
  return (
    <div className="centered" role="alert">
      <p>{problem}</p>
      <button className="btn" onClick={check}>Try again</button>
    </div>
  );
}

function Private({ children }) {
  const { user } = useAuth();
  if (user === undefined) return <CheckingLogin />;
  return user ? children : <Navigate to="/login" replace />;
}

function LoggedOutOnly({ children }) {
  const { user } = useAuth();
  if (user === undefined) return <CheckingLogin />;
  return user ? <Navigate to="/app" replace /> : children;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={loading}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<LoggedOutOnly><AuthPage key="login" mode="login" /></LoggedOutOnly>} />
              <Route path="/signup" element={<LoggedOutOnly><AuthPage key="signup" mode="signup" /></LoggedOutOnly>} />
              <Route path="/app/*" element={<Private><Dashboard /></Private>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
