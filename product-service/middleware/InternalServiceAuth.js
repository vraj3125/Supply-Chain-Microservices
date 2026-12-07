import { timingSafeEqual } from "node:crypto";

export const authenticateInternalService = (req, res, next) => {
  const expected = process.env.INTERNAL_SERVICE_TOKEN || "";
  const supplied = req.get("x-internal-service-token") || "";
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);

  if (!expected || expectedBuffer.length !== suppliedBuffer.length ||
      !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return res.status(401).json({ success: false, message: "Unauthorized service request" });
  }
  return next();
};
