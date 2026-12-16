import crypto from "crypto";

export type PortalRole = "CUSTOMER" | "PARTNER" | "ADMIN";

export const COOKIE_NAMES: Record<PortalRole, string> = {
  CUSTOMER: "fh_customer_session",
  PARTNER: "fh_partner_session",
  ADMIN: "fh_admin_session",
};

const SECRET = process.env.AUTH_SECRET || "fixhub_uas_jgu_secret_key_2026";

export function signSessionToken(userId: string): string {
  const sig = crypto
    .createHmac("sha256", SECRET)
    .update(userId)
    .digest("hex")
    .slice(0, 24);
  return `${userId}.${sig}`;
}

export function verifySessionToken(token?: string | null): string | null {
  if (!token || !token.includes(".")) return null;
  const [userId, sig] = token.split(".");
  if (!userId || !sig) return null;
  const expected = crypto
    .createHmac("sha256", SECRET)
    .update(userId)
    .digest("hex")
    .slice(0, 24);
  return sig === expected ? userId : null;
}
