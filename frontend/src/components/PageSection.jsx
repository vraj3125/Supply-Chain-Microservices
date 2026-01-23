const PageSection = ({ title, subtitle, actions, children }) => (
  <section style={{ marginBottom: 40 }}>
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: 12,
        marginBottom: 16,
        flexWrap: "wrap",
      }}
    >
      <div>
        <h2 style={{ margin: "0 0 4px" }}>{title}</h2>
        {subtitle && (
          <p style={{ margin: 0, color: "#94a3b8", maxWidth: 560 }}>{subtitle}</p>
        )}
      </div>
      {actions}
    </div>
    {children}
  </section>
);

export default PageSection;

