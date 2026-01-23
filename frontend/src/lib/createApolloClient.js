import {
  ApolloClient,
  InMemoryCache,
  HttpLink,
  from,
} from "@apollo/client";
import { setContext } from "@apollo/client/link/context";

const gatewayUrl = import.meta.env.VITE_GATEWAY_URL || "http://localhost:3000";

export const createApolloClient = (token) => {
  const httpLink = new HttpLink({
    uri: `${gatewayUrl}/order/graphql`,
  });

  const authLink = setContext((_, { headers }) => ({
    headers: {
      ...headers,
      Authorization: token ? `Bearer ${token}` : "",
    },
  }));

  return new ApolloClient({
    link: from([authLink, httpLink]),
    cache: new InMemoryCache(),
  });
};

