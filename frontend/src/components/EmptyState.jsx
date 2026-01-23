const EmptyState = ({ title, description, action }) => (
  <div
    className="card"
    style={{ textAlign: "center", display: "grid", gap: 12 }}
  >
    <h3 style={{ margin: 0 }}>{title}</h3>
    <p style={{ margin: 0, color: "#94a3b8" }}>{description}</p>
    {action}
  </div>
);

export default EmptyState;

