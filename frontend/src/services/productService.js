import apiClient, { withAuth } from "./apiClient";

export const fetchAllProducts = async () => {
  const { data } = await apiClient.get("/product");
  return data;
};

export const fetchProductById = async (id) => {
  const { data } = await apiClient.get(`/product/${id}`);
  return data;
};

export const createProduct = (formData, token) => {
  const authHeaders = withAuth(token).headers;
  return apiClient.post("/product/create-product", formData, {
    headers: {
      ...authHeaders,
      "Content-Type": "multipart/form-data",
    },
  });
};

export const deleteProductById = (id, token) =>
  apiClient.delete(`/product/delete-product/${id}`, withAuth(token));

export const updateProductById = (id, formData, token) => {
  const authHeaders = withAuth(token).headers;
  return apiClient.put(`/product/update-product/${id}`, formData, {
    headers: {
      ...authHeaders,
      "Content-Type": "multipart/form-data",
    },
  });
};

