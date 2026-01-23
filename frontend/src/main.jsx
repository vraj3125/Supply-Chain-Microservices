import React, { useMemo } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ApolloProvider } from "@apollo/client";
import App from "./App";
import "./styles/global.css";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { createApolloClient } from "./lib/createApolloClient";

const ApolloWrapper = () => {
  const { getToken } = useAuth();
  const token = getToken();

  const client = useMemo(() => createApolloClient(token), [token]);

  return (
    <ApolloProvider client={client}>
      <App />
    </ApolloProvider>
  );
};

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <ApolloWrapper />
        </div>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);

