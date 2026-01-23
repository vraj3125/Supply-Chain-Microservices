## SupplyChain OneView (Frontend)

This React application extends the provided MERN microservices (user, supplier, product, order + API gateway) with a single-pane dashboard. All HTTP calls are routed through the existing gateway so you can keep the backend folders untouched.

### Features

- **Auth flows**: User and supplier login/signup wired to `/user` and `/supplier` endpoints (with OTP messaging hints).
- **User dashboard**: Profiles fetched via `/user/profile` and GraphQL `orders` query (`/order/graphql`).
- **Supplier console**: Cloudinary-backed product creation, inventory filtering, and delete actions through `/product` routes.
- **Marketplace**: Public product catalog with search and cache-hit awareness.
- **State management**: Lightweight `AuthContext` with token persistence, Axios client, and Apollo Client instance scoped to the gateway URL.

### Getting Started

```bash
cd frontend
cp env.example .env.local # set VITE_GATEWAY_URL (default http://localhost:3000)
npm install
npm run dev
```

### Environment variables

| Key | Description |
| --- | --- |
| `VITE_GATEWAY_URL` | Base URL that points to the Express API gateway (e.g., `http://localhost:3000`). |
| `VITE_DEV_PROXY` (optional) | If set, `/api/*` requests during `npm run dev` are proxied to this target. Leave empty when not needed. |

### Tech stack

- React 18 + Vite + React Router 7
- Axios for REST calls, Apollo Client 3 for GraphQL
- Day.js for date formatting

### Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server. |
| `npm run build` | Production build (already verified). |
| `npm run preview` | Preview the production build. |

### Notes

- All API requests expect the backend services (and gateway) to be running with the same routes as the provided repo.
- Supplier product creation requires a real image file (Cloudinary credentials are read by the backend as before).
- The UI intentionally stays dependency-light (no heavy component libraries) to keep focus on the integration logic.

