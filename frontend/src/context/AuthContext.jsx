import { createContext, useContext, useMemo, useState } from "react";

const STORAGE_KEYS = {
  user: "sc-user",
  supplier: "sc-supplier",
  role: "sc-active-role",
};

const readStorage = (key) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

const writeStorage = (key, value) => {
  if (value === undefined) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(key, JSON.stringify(value));
};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => readStorage(STORAGE_KEYS.user));
  const [supplier, setSupplier] = useState(() =>
    readStorage(STORAGE_KEYS.supplier)
  );
  const [activeRole, setActiveRole] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.role) || "user";
  });

  const persistRole = (role) => {
    setActiveRole(role);
    localStorage.setItem(STORAGE_KEYS.role, role);
  };

  const login = (role, payload) => {
    if (role === "supplier") {
      setSupplier(payload);
      writeStorage(STORAGE_KEYS.supplier, payload);
    } else {
      setUser(payload);
      writeStorage(STORAGE_KEYS.user, payload);
    }
    persistRole(role);
  };

  const logout = (role = activeRole) => {
    if (role === "supplier") {
      setSupplier(null);
      localStorage.removeItem(STORAGE_KEYS.supplier);
    } else {
      setUser(null);
      localStorage.removeItem(STORAGE_KEYS.user);
    }
    if (role === activeRole) {
      const fallback = role === "supplier" ? "user" : "supplier";
      const nextRole =
        fallback === "supplier"
          ? supplier
            ? "supplier"
            : "user"
          : user
          ? "user"
          : "supplier";
      persistRole(nextRole);
    }
  };

  const getToken = (role = activeRole) => {
    if (role === "supplier") {
      return supplier?.token || "";
    }
    return user?.token || "";
  };

  const isAuthenticated = (role = activeRole) => {
    return Boolean(role === "supplier" ? supplier?.token : user?.token);
  };

  const value = useMemo(
    () => ({
      user,
      supplier,
      activeRole,
      login,
      logout,
      setActiveRole: persistRole,
      getToken,
      isAuthenticated,
    }),
    [user, supplier, activeRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
};

