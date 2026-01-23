import { useNavigate } from "react-router-dom";
import PageSection from "../components/PageSection";

const highlights = [
  {
    title: "API Gateway aware",
    subtitle:
      "All HTTP calls route through the existing Express gateway so the frontend mirrors production traffic.",
  },
  {
    title: "Microservice coverage",
    subtitle:
      "User, supplier, product REST endpoints plus order GraphQL flow wired end-to-end.",
  },
  {
    title: "Modern UX",
    subtitle:
      "React Router powered SPA with optimistic UI states, loaders, and contextual messaging.",
  },
];

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="grid" style={{ gap: 32 }}>
      <section className="card" style={{ textAlign: "center" }}>
        <p className="pill info" style={{ margin: "0 auto 16px" }}>
          Supply chain control tower
        </p>
        <h1 style={{ margin: 0, fontSize: "clamp(32px, 5vw, 48px)" }}>
          One interface for every service
        </h1>
        <p style={{ color: "#64748b", marginBottom: 24 }}>
          Manage buyers, suppliers, inventory and orders without touching the
          backend. This frontend leans on your MERN microservices and keeps the
          gateway contract intact.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: 16 }}>
          <button className="btn btn-primary" onClick={() => navigate("/products")}>
            Browse Products
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => navigate("/auth/user/login")}
          >
            Sign In
          </button>
        </div>
      </section>

      <PageSection
        title="Why this frontend?"
        subtitle="It translates existing microservice capabilities into a cohesive supply chain UI."
      >
        <div className="grid two">
          {highlights.map((item) => (
            <div key={item.title} className="card">
              <h3 style={{ margin: "0 0 8px" }}>{item.title}</h3>
              <p style={{ margin: 0, color: "#94a3b8" }}>{item.subtitle}</p>
            </div>
          ))}
        </div>
      </PageSection>

      <PageSection
        title="Covered services"
        subtitle="Direct integrations with the provided backend folders."
      >
        <div className="grid two">
          <div className="card">
            <h4>User & Supplier services</h4>
            <ul>
              <li>Rate-limited login & signup flows</li>
              <li>Profile retrieval via JWT protected routes</li>
            </ul>
          </div>
          <div className="card">
            <h4>Product service</h4>
            <ul>
              <li>Browse catalog with cache awareness</li>
              <li>Supplier-side CRUD with Cloudinary upload hook</li>
            </ul>
          </div>
          <div className="card">
            <h4>Order service (GraphQL)</h4>
            <ul>
              <li>Read operations via Apollo Client</li>
              <li>Ready-made mutations for future UX</li>
            </ul>
          </div>
          <div className="card">
            <h4>API Gateway</h4>
            <ul>
              <li>Single env var to swap between environments</li>
              <li>Optional proxy for local cross-origin relief</li>
            </ul>
          </div>
        </div>
      </PageSection>
    </div>
  );
};

export default HomePage;

