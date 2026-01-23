const Footer = () => (
  <footer
    style={{
      padding: "32px 0",
      marginTop: "auto",
      borderTop: "1px solid rgba(226,232,240,0.7)",
      background: "#fff",
    }}
  >
    <div
      style={{
        width: "min(1200px, calc(100% - 32px))",
        margin: "0 auto",
        display: "flex",
        flexWrap: "wrap",
        gap: "12px",
        justifyContent: "space-between",
        color: "#94a3b8",
        fontSize: 14,
      }}
    >
      <span>© {new Date().getFullYear()} SupplyChain OneView</span>
      <span>Built on MERN • Gateway-first API integration</span>
    </div>
  </footer>
);

export default Footer;

