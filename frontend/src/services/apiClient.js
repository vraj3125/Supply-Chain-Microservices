import axios from "axios";

const baseURL = import.meta.env.VITE_GATEWAY_URL || "http://localhost:3000";

const apiClient = axios.create({
  baseURL,
  timeout: 20000,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      "Unknown error";
    return Promise.reject(new Error(message));
  }
);

export const withAuth = (token) => ({
  headers: {
    Authorization: token ? `Bearer ${token}` : undefined,
  },
});

export default apiClient;

