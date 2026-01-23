import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/", label: "Home" },
  { to: "/products", label: "Products" },
  { to: "/dashboard", label: "Dashboard", protected: "user" },
  { to: "/supplier/console", label: "Supplier Console", protected: "supplier" },
];

const brandGradient =
  "linear-gradient(120deg, #2563eb 0%, #0ea5e9 45%, #10b981 100%)";

const Navbar = () => {
  const { isAuthenticated, logout, activeRole } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout(activeRole);
    navigate("/");
  };

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        backdropFilter: "blur(12px)",
        background: "rgba(248, 250, 252, 0.85)",
        borderBottom: "1px solid rgba(226, 232, 240, 0.8)",
      }}
    >
      <nav
        style={{
          width: "min(1200px, calc(100% - 32px))",
          margin: "0 auto",
          padding: "18px 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
        }}
      >
        <div
          style={{
            fontWeight: 800,
            fontSize: 22,
            background: brandGradient,
            color: "transparent",
            backgroundClip: "text",
          }}
        >
          SupplyChain OneView
        </div>

        <div
          style={{
            display: "flex",
            gap: "18px",
            alignItems: "center",
            flexWrap: "wrap",
            justifyContent: "flex-end",
          }}
        >
          {links.map((link) => {
            if (link.protected && !isAuthenticated(link.protected)) {
              return null;
            }
            return (
              <NavLink
                key={link.to}
                to={link.to}
                style={({ isActive }) => ({
                  fontWeight: 600,
                  color: isActive ? "#2563eb" : "#475569",
                })}
              >
                {link.label}
              </NavLink>
            );
          })}

          {isAuthenticated(activeRole) ? (
            <button className="btn btn-secondary" onClick={handleLogout}>
              Logout
            </button>
          ) : (
            <>
              <button
                className="btn btn-secondary"
                onClick={() => navigate("/auth/user/login")}
              >
                User Login
              </button>
              <button
                className="btn btn-primary"
                onClick={() => navigate("/auth/supplier/login")}
              >
                Supplier Login
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Navbar;

