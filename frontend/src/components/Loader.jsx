const Loader = ({ label = "Loading..." }) => (
  <div
    className="card"
    style={{
      display: "flex",
      alignItems: "center",
      gap: 12,
      color: "#475569",
    }}
  >
    <span className="spinner" />
    <span>{label}</span>
    <style>
      {`
        .spinner {
          width: 18px;
          height: 18px;
          border: 3px solid rgba(148, 163, 184, 0.6);
          border-top-color: #2563eb;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}
    </style>
  </div>
);

export default Loader;

