export function rateLimit(max, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const arr = (hits.get(req.ip) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: "too_many_requests" });
    arr.push(now);
    hits.set(req.ip, arr);
    if (hits.size > 5000) hits.clear();
    next();
  };
}
