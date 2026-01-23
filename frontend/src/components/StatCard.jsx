const StatCard = ({ label, value, trend, icon }) => (
  <div className="card">
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <div>
        <p style={{ margin: 0, color: "#94a3b8", fontSize: 14 }}>{label}</p>
        <h2 style={{ margin: "8px 0 0" }}>{value}</h2>
      </div>
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 16,
          background: "rgba(37, 99, 235, 0.1)",
          display: "grid",
          placeItems: "center",
          color: "#2563eb",
          fontSize: 20,
        }}
      >
        {icon}
      </div>
    </div>
    {trend && (
      <p style={{ margin: "12px 0 0", color: trend.includes("+") ? "#059669" : "#b91c1c" }}>
        {trend}
      </p>
    )}
  </div>
);

export default StatCard;

