import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking, null = logged out

  useEffect(() => {
    api("/auth/me").then(setUser, () => setUser(null));
  }, []);

  const enter = useCallback(async (path, body) => setUser(await api(path, { method: "POST", body })), []);
  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
  }, []);
  const expire = useCallback(() => setUser(null), []);

  const value = useMemo(() => ({ user, enter, logout, expire }), [user, enter, logout, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
