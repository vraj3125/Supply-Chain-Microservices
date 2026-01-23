import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@apollo/client";
import { useAuth } from "../context/AuthContext";
import { fetchUserProfile } from "../services/userService";
import { GET_ORDERS } from "../graphql/queries";
import StatCard from "../components/StatCard";
import OrdersTable from "../components/OrdersTable";
import Loader from "../components/Loader";

const DashboardPage = () => {
  const { getToken } = useAuth();
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState("");
  const token = getToken("user");

  useEffect(() => {
    const loadProfile = async () => {
      if (!token) return;
      try {
        const { data } = await fetchUserProfile(token);
        setProfile(data.user || data);
      } catch (err) {
        setProfileError(err.message || "Failed to load profile");
      }
    };

    loadProfile();
  }, [token]);

  const {
    data: orderData,
    loading: ordersLoading,
    error: ordersError,
  } = useQuery(GET_ORDERS, {
    fetchPolicy: "cache-and-network",
    skip: !token,
  });

  const stats = useMemo(() => {
    const orders = orderData?.orders || [];
    const totalValue = orders.reduce(
      (acc, order) => acc + (order.totalprice || 0),
      0
    );
    const activeDeliveries = orders.filter(
      (order) => order.deliveryStatus !== "Delivered"
    ).length;

    return [
      {
        label: "Total orders",
        value: orders.length,
        icon: "🧾",
      },
      {
        label: "Lifetime value",
        value: `$${totalValue.toFixed(2)}`,
        icon: "💰",
      },
      { label: "Active deliveries", value: activeDeliveries, icon: "🚚" },
    ];
  }, [orderData]);

  return (
    <div className="grid" style={{ gap: 24 }}>
      <div className="page-heading">
        <h1>Buyer console</h1>
        <p>Data served from /user/profile and /order/graphql.</p>
      </div>

      <section className="grid two">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Profile</h2>
        {profileError && <div className="inline-alert">{profileError}</div>}
        {profile ? (
          <div>
            <p>
              <strong>{profile.username || profile.email}</strong>
            </p>
            <p>Email: {profile.email}</p>
            <p>Phone: {profile.phonenumber}</p>
            <p>Type: {profile.type}</p>
          </div>
        ) : (
          <Loader label="Fetching profile..." />
        )}
      </section>

      <section>
        <h2>Recent orders</h2>
        {ordersError && (
          <div className="inline-alert">
            {ordersError.message || "Order query failed"}
          </div>
        )}
        {ordersLoading ? (
          <Loader label="Loading orders via GraphQL..." />
        ) : (
          <OrdersTable orders={orderData?.orders} />
        )}
      </section>
    </div>
  );
};

export default DashboardPage;

