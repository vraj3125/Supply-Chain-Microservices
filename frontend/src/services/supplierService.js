import apiClient, { withAuth } from "./apiClient";

export const signupSupplier = (payload) =>
  apiClient.post("/supplier/signup", payload);

export const loginSupplier = (payload) =>
  apiClient.post("/supplier/login", payload);

export const fetchSupplierProfile = (token) =>
  apiClient.get("/supplier/profile", withAuth(token));

export const parseSupplierLoginResponse = (data) => {
  const supplier = data?.supplierSchema || data;
  return {
    email: supplier.email,
    token: supplier.token,
  };
};

