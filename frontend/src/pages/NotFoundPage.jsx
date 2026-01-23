import { Link } from "react-router-dom";

const NotFoundPage = () => (
  <div className="card" style={{ textAlign: "center" }}>
    <h1>404</h1>
    <p>We could not find that page.</p>
    <Link to="/" className="btn btn-primary">
      Go home
    </Link>
  </div>
);

export default NotFoundPage;

