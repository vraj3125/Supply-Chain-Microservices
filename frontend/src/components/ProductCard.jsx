import dayjs from "dayjs";

const ProductCard = ({ product, actions }) => {
  const isExpired = dayjs(product.expiryDate).isBefore(dayjs());

  return (
    <div className="card" style={{ display: "flex", gap: 20 }}>
      {product.image && (
        <img
          src={product.image}
          alt={product.name}
          style={{
            width: 140,
            height: 140,
            objectFit: "cover",
            borderRadius: 16,
            border: "1px solid #e2e8f0",
          }}
        />
      )}
      <div style={{ flex: 1 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>{product.name}</h3>
            <p style={{ margin: 0, color: "#64748b" }}>{product.category}</p>
          </div>
          <span className={`pill ${isExpired ? "warning" : "success"}`}>
            {isExpired ? "Expired" : "Active"}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: 12,
            margin: "16px 0",
          }}
        >
          <div>
            <p style={{ margin: 0, color: "#94a3b8", fontSize: 12 }}>Price</p>
            <strong>${product.price}</strong>
          </div>
          <div>
            <p style={{ margin: 0, color: "#94a3b8", fontSize: 12 }}>Stock</p>
            <strong>
              {product.stock} {product.unit}
            </strong>
          </div>
          <div>
            <p style={{ margin: 0, color: "#94a3b8", fontSize: 12 }}>
              Min Order
            </p>
            <strong>{product.minOrderQty}</strong>
          </div>
          <div>
            <p style={{ margin: 0, color: "#94a3b8", fontSize: 12 }}>Expires</p>
            <strong>{dayjs(product.expiryDate).format("DD MMM YYYY")}</strong>
          </div>
        </div>

        {actions && (
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductCard;

