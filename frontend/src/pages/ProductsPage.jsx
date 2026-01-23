import { useEffect, useMemo, useState } from "react";
import ProductCard from "../components/ProductCard";
import Loader from "../components/Loader";
import EmptyState from "../components/EmptyState";
import PageSection from "../components/PageSection";
import { fetchAllProducts } from "../services/productService";

const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await fetchAllProducts();
      setProducts(response.products || []);
    } catch (err) {
      setError(err.message || "Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filtered = useMemo(() => {
    if (!search) return products;
    return products.filter((product) =>
      product.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [products, search]);

  return (
    <>
      <div className="page-heading">
        <h1>Marketplace</h1>
        <p>Discover supplier inventory sourced directly from the product microservice.</p>
      </div>

      <PageSection
        title="Catalog"
        subtitle="Live data via /product service behind the API gateway."
        actions={
          <div style={{ display: "flex", gap: 12 }}>
            <input
              placeholder="Search product"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ padding: "10px 16px", borderRadius: 999, border: "1px solid #cbd5f5" }}
            />
            <button className="btn btn-secondary" onClick={loadProducts}>
              Refresh
            </button>
          </div>
        }
      >
        {loading && <Loader label="Fetching catalog..." />}
        {error && <div className="inline-alert">{error}</div>}
        {!loading && !filtered.length ? (
          <EmptyState
            title="No products yet"
            description="Suppliers can add inventory from their console."
          />
        ) : (
          <div className="grid" style={{ gap: 20 }}>
            {filtered.map((product) => (
              <ProductCard
                key={product._id || product.id}
                product={product}
              />
            ))}
          </div>
        )}
      </PageSection>
    </>
  );
};

export default ProductsPage;

