import jwt from 'jsonwebtoken';
import axios from 'axios';

export const authenticateUser = async (req, res, next) => {
  const authorization = req.get("Authorization") || "";
  const token = req.params.token || (authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "");

  if (!token) {
    return res.status(401).json({ success: false, message: "Access denied. No bearer token provided." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.email) {
      return res.status(401).json({ success: false, message: "Invalid token." });
    }

    const response = await axios.get(
      `${process.env.BASE_URL}/supplier/profile`,
      {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 5000
      }
    );

    const principal = response.data?.supplier;
    if (!principal?._id) {
      return res.status(401).json({ success: false, message: "Unauthorized." });
    }

    req.user = principal;
    return next();
  } catch (error) {
    // Avoid logging tokens or upstream response bodies.
    const status = error.name === "TokenExpiredError" || error.name === "JsonWebTokenError"
      ? 401
      : error.code === "ECONNABORTED" || error.code === "ETIMEDOUT" ? 503 : 401;
    if (status === 503) {
      return res.status(503).json({ success: false, message: "Authentication service timed out." });
    }
    return res.status(401).json({ success: false, message: "Unauthorized access." });
  }
};
