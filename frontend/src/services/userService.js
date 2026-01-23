import apiClient, { withAuth } from "./apiClient";

export const signupUser = (payload) => apiClient.post("/user/signup", payload);

export const loginUser = (payload) => apiClient.post("/user/login", payload);

export const fetchUserProfile = (token) =>
  apiClient.get("/user/profile", withAuth(token));

export const parseUserLoginResponse = (data) => {
  const user = data?.UserSchema || data;
  return {
    email: user.email,
    token: user.token,
  };
};

