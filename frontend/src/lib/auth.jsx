import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking, null = logged out

  const [problem, setProblem] = useState(""); // why we couldn't check

  const check = useCallback(() => {
    setProblem("");
    // Only a 401 means logged out. After any other failure the person may still be logged in.
    api("/auth/me").then(setUser, (e) => (e.status === 401 ? setUser(null) : setProblem(e.message)));
  }, []);
  useEffect(check, [check]);

  const enter = useCallback(async (path, body) => setUser(await api(path, { method: "POST", body })), []);
  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
  }, []);
  const expire = useCallback(() => setUser(null), []);

  const value = useMemo(() => ({ user, problem, check, enter, logout, expire }), [user, problem, check, enter, logout, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
