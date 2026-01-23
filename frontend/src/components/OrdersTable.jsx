import dayjs from "dayjs";

const OrdersTable = ({ orders = [] }) => {
  if (!orders.length) {
    return (
      <div className="card">
        <p style={{ margin: 0, color: "#94a3b8" }}>
          No orders yet. Create one through the order service GraphQL mutation.
        </p>
      </div>
    );
  }

  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <table className="table">
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Status</th>
            <th>Total</th>
            <th>Delivery</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>{order.orderId}</td>
              <td>
                <span className="pill info">{order.status}</span>
              </td>
              <td>${order.totalprice?.toFixed(2)}</td>
              <td>{order.deliveryStatus}</td>
              <td>{dayjs(order.createdAt).format("DD MMM YYYY HH:mm")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default OrdersTable;

