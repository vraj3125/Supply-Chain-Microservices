import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { fetchSupplierProfile } from "../services/supplierService";
import {
  createProduct,
  deleteProductById,
  fetchAllProducts,
} from "../services/productService";
import ProductCard from "../components/ProductCard";
import Loader from "../components/Loader";
import PageSection from "../components/PageSection";
import EmptyState from "../components/EmptyState";

const defaultProductForm = {
  name: "",
  category: "",
  price: "",
  unit: "kg",
  stock: "",
  minOrderQty: "",
  expiryDate: "",
  qualityScore: "",
  origin: "",
  bulkDiscounts: "",
};

const SupplierConsolePage = () => {
  const { getToken } = useAuth();
  const token = getToken("supplier");
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(defaultProductForm);
  const [image, setImage] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      if (!token) {
        setFeedback("Missing supplier token. Please login again.");
        setLoading(false);
        return;
      }
      const [{ data: profileData }, productsResponse] = await Promise.all([
        fetchSupplierProfile(token),
        fetchAllProducts(),
      ]);
      setProfile(profileData.supplier || profileData);
      setProducts(productsResponse.products || []);
    } catch (err) {
      setFeedback(err.message || "Failed to fetch supplier data");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const myProducts = useMemo(() => {
    if (!profile) return [];
    return products.filter(
      (product) =>
        product.supplier === profile._id ||
        product.supplier?._id === profile._id
    );
  }, [products, profile]);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback("");
    try {
      const data = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          data.append(key, value);
        }
      });
      if (image) {
        data.append("image", image);
      }
      await createProduct(data, token);
      setForm(defaultProductForm);
      setImage(null);
      setFeedback("Product created successfully.");
      await loadData();
    } catch (err) {
      setFeedback(err.message || "Product creation failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (productId) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await deleteProductById(productId, token);
      await loadData();
    } catch (err) {
      setFeedback(err.message || "Delete failed");
    }
  };

  return (
    <div className="grid" style={{ gap: 24 }}>
      <div className="page-heading">
        <h1>Supplier console</h1>
        <p>Direct hooks into /supplier and /product services.</p>
      </div>

      {feedback && <div className="inline-alert">{feedback}</div>}

      {loading ? (
        <Loader label="Loading supplier context..." />
      ) : (
        <>
          <section className="card">
            <h2>Profile</h2>
            {profile ? (
              <div
                style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}
              >
                <div>
                  <p style={{ margin: 0, color: "#94a3b8" }}>Company</p>
                  <strong>{profile.businessName}</strong>
                </div>
                <div>
                  <p style={{ margin: 0, color: "#94a3b8" }}>Email</p>
                  <strong>{profile.email}</strong>
                </div>
                <div>
                  <p style={{ margin: 0, color: "#94a3b8" }}>Phone</p>
                  <strong>{profile.phoneNumber}</strong>
                </div>
              </div>
            ) : (
              <p>No profile found. Re-login as supplier.</p>
            )}
          </section>

          <PageSection
            title="Add product"
            subtitle="Uploads image to Cloudinary helper and publishes an event."
          >
            <form
              onSubmit={handleCreateProduct}
              className="card"
              style={{ display: "grid", gap: 16 }}
            >
              <div className="grid two">
                {Object.entries(form).map(([key, value]) => {
                  const isNumber = ["price", "stock", "minOrderQty", "qualityScore"].includes(
                    key
                  );
                  if (key === "unit") {
                    return (
                      <label key={key} className="input-group">
                        <span>Unit</span>
                        <select
                          value={value}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                        >
                          <option value="kg">kg</option>
                          <option value="g">g</option>
                          <option value="l">l</option>
                          <option value="ml">ml</option>
                          <option value="pieces">pieces</option>
                        </select>
                      </label>
                    );
                  }

                  if (key === "bulkDiscounts") {
                    return (
                      <label key={key} className="input-group">
                        <span>Bulk discounts (JSON)</span>
                        <textarea
                          value={value}
                          placeholder='e.g. [{"minQty":100,"discount":5}]'
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          rows={3}
                        />
                      </label>
                    );
                  }

                  return (
                    <label key={key} className="input-group">
                      <span>{key}</span>
                      <input
                        value={value}
                        type={key === "expiryDate" ? "date" : isNumber ? "number" : "text"}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        required={!["bulkDiscounts", "qualityScore"].includes(key)}
                      />
                    </label>
                  );
                })}
              </div>
              <label className="input-group">
                <span>Product image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImage(e.target.files?.[0] || null)}
                  required
                />
              </label>
              <button className="btn btn-primary" disabled={submitting}>
                {submitting ? "Submitting..." : "Create product"}
              </button>
            </form>
          </PageSection>

          <PageSection
            title="Inventory"
            subtitle="Filtered from /product list by supplierId."
          >
            {!myProducts.length ? (
              <EmptyState
                title="No products yet"
                description="Add your first SKU using the form above."
              />
            ) : (
              <div className="grid" style={{ gap: 16 }}>
                {myProducts.map((product) => (
                  <ProductCard
                    key={product._id || product.id}
                    product={product}
                    actions={
                      <button
                        className="btn btn-secondary"
                        onClick={() => handleDelete(product._id || product.id)}
                      >
                        Delete
                      </button>
                    }
                  />
                ))}
              </div>
            )}
          </PageSection>
        </>
      )}
    </div>
  );
};

export default SupplierConsolePage;

