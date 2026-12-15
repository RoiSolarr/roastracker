import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Returns true when the request carries the correct APP_API_KEY.
// If APP_API_KEY is not configured, every call is rejected (secure by default).
export function hasValidApiKey(req: Request): boolean {
  const expected = process.env.APP_API_KEY;
  if (!expected) return false;
  const header = req.headers.get("x-api-key");
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const given = header ?? bearer ?? "";
  return safeEqual(given, expected);
}
