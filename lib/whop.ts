import { createHmac, timingSafeEqual } from "node:crypto";
import type { Payment, PaymentStatus } from "./types";

// Verifies a Whop webhook. Whop signs HMAC SHA256 over "{webhook-id}.{webhook-timestamp}.{raw body}",
// base64 encoded, and sends it as "v1,<signature>" in the webhook-signature header.
// The ws_ secret is used exactly as Whop gives it.
export function verifyWhopSignature(rawBody: string, headers: Headers, secret: string): boolean {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatureHeader = headers.get("webhook-signature");
  if (!id || !timestamp || !signatureHeader) return false;

  // Reject anything more than 5 minutes away from now (replay protection).
  const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(ageSeconds) || ageSeconds > 300) return false;

  const expected = createHmac("sha256", secret).update(`${id}.${timestamp}.${rawBody}`).digest("base64");
  const expectedBuf = Buffer.from(expected);

  return signatureHeader.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const given = Buffer.from(sig);
    return given.length === expectedBuf.length && timingSafeEqual(given, expectedBuf);
  });
}

// Whop money fields can be a number, a decimal string, or an object like { amount: "97.00" }.
function money(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number.parseFloat(value) || 0;
  if (typeof value === "object" && "amount" in value) {
    return money((value as { amount: unknown }).amount);
  }
  return 0;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export type NormalizedEvent =
  | { kind: "payment"; payment: Payment }
  | { kind: "refund"; paymentId: string; amount: number }
  | { kind: "ignored"; reason: string };

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});

function statusFor(type: string, amount: number, refunded: number): PaymentStatus | null {
  switch (type) {
    case "payment.succeeded":
      if (refunded > 0 && refunded >= amount) return "refunded";
      if (refunded > 0) return "partially_refunded";
      return "succeeded";
    case "payment.failed":
      return "failed";
    case "payment.canceled":
      return "canceled";
    case "payment.created":
    case "payment.pending":
    case "payment.authorized":
    case "payment.requires_action":
      return "pending";
    default:
      return null;
  }
}

export function normalizeWhopEvent(event: unknown): NormalizedEvent {
  const e = asObj(event);
  const type = typeof e.type === "string" ? e.type : "";
  const data = asObj(e.data);

  if (type.startsWith("refund.")) {
    const nested = asObj(data.payment);
    const paymentId =
      (typeof data.payment_id === "string" && data.payment_id) ||
      (typeof nested.id === "string" && nested.id) ||
      "";
    if (!paymentId) return { kind: "ignored", reason: "refund event without a payment id" };
    return { kind: "refund", paymentId, amount: r2(money(data.amount)) };
  }

  if (!type.startsWith("payment.")) {
    return { kind: "ignored", reason: `event type "${type || "unknown"}" is not tracked` };
  }

  const id = typeof data.id === "string" ? data.id : "";
  if (!id) return { kind: "ignored", reason: "payment event without an id" };

  // Use the USD value when the customer paid in another currency.
  // Tax is collected for the government, so it is neither revenue nor a fee.
  const total = money(data.total);
  const usdTotal = money(data.usd_total);
  const scale = usdTotal > 0 && total > 0 ? usdTotal / total : 1;
  const gross = usdTotal > 0 ? usdTotal : total;
  // data.tax is an object like { amount: { amount: "11.64" } }, which money() unwraps.
  const amount = r2(Math.max(0, gross - money(data.tax) * scale));
  const preTaxShare = gross > 0 ? amount / gross : 1;
  const refunded = r2(money(data.refunded_amount) * scale * preTaxShare);
  const afterFees = data.amount_after_fees == null ? null : money(data.amount_after_fees) * scale;
  const status = statusFor(type, amount, refunded);
  if (!status) return { kind: "ignored", reason: `event type "${type}" is not tracked` };

  // Only money that was actually charged carries fees.
  const charged = status === "succeeded" || status === "refunded" || status === "partially_refunded";
  const fees = charged && afterFees !== null ? r2(Math.max(0, amount - afterFees)) : 0;

  const metadata = asObj(data.metadata);
  const campaignRaw = metadata.utm_campaign ?? metadata.campaign;
  const campaign = typeof campaignRaw === "string" && campaignRaw.trim() ? campaignRaw.trim() : null;

  const product = asObj(data.product);
  const lineItem = asObj(Array.isArray(data.line_items) ? data.line_items[0] : null);
  const productName =
    (typeof lineItem.product_title === "string" && lineItem.product_title) ||
    (typeof product.title === "string" && product.title) ||
    (typeof data.product_id === "string" && data.product_id) ||
    null;

  const occurred =
    (typeof data.paid_at === "string" && data.paid_at) ||
    (typeof data.created_at === "string" && data.created_at) ||
    (typeof e.timestamp === "string" && e.timestamp) ||
    new Date().toISOString();

  return {
    kind: "payment",
    payment: {
      external_id: id,
      occurred_at: new Date(occurred).toISOString(),
      amount,
      refunded_amount: refunded,
      fees,
      status,
      campaign,
      product: productName,
      source: "whop",
    },
  };
}