import { NextResponse } from "next/server";
import { hasValidApiKey } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import type { Payment, PaymentStatus } from "@/lib/types";
import { normalizeWhopEvent, verifyWhopSignature } from "@/lib/whop";

export const dynamic = "force-dynamic";

const SETTLED: PaymentStatus[] = ["succeeded", "refunded", "partially_refunded"];

// Events can arrive twice or out of order, so never let a late "pending" or "failed"
// event overwrite a payment that already succeeded, and never lower a refund total.
function merge(existing: Payment | null, incoming: Payment): Payment | null {
  if (!existing) return incoming;
  const existingSettled = SETTLED.includes(existing.status);
  const incomingSettled = SETTLED.includes(incoming.status);
  if (existingSettled && !incomingSettled) return null;

  const refunded = Math.max(existing.refunded_amount, incoming.refunded_amount);
  let status = incoming.status;
  if (incomingSettled) {
    status = refunded <= 0 ? "succeeded" : refunded >= incoming.amount ? "refunded" : "partially_refunded";
  }
  return { ...incoming, refunded_amount: refunded, status, campaign: incoming.campaign ?? existing.campaign };
}

export async function POST(req: Request) {
  const raw = await req.text();

  // Accept either a valid Whop signature (Whop calls this URL directly)
  // or the app API key (n8n forwards the event here).
  const secret = process.env.WHOP_WEBHOOK_SECRET;
  const signed = secret ? verifyWhopSignature(raw, req.headers, secret) : false;
  if (!signed && !hasValidApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let event: unknown;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  const normalized = normalizeWhopEvent(event);
  if (normalized.kind === "ignored") {
    // Answer 200 so Whop does not keep retrying events we do not track.
    return NextResponse.json({ ok: true, ignored: normalized.reason });
  }

  try {
    const sb = getSupabase();

    if (normalized.kind === "refund") {
      const { data, error } = await sb
        .from("payments")
        .select("amount, refunded_amount")
        .eq("external_id", normalized.paymentId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) {
        return NextResponse.json({ ok: true, ignored: "refund for a payment we have not stored yet" });
      }
      const amount = Number(data.amount);
      const refunded = Math.max(Number(data.refunded_amount), normalized.amount);
      const status: PaymentStatus = refunded >= amount ? "refunded" : "partially_refunded";
      const { error: updateError } = await sb
        .from("payments")
        .update({ refunded_amount: refunded, status })
        .eq("external_id", normalized.paymentId);
      if (updateError) throw new Error(updateError.message);
      return NextResponse.json({ ok: true, refund: normalized.paymentId, status });
    }

    const incoming = normalized.payment;
    const { data: existing, error: readError } = await sb
      .from("payments")
      .select("external_id, occurred_at, amount, refunded_amount, fees, status, campaign, product, source")
      .eq("external_id", incoming.external_id)
      .maybeSingle();
    if (readError) throw new Error(readError.message);

    const row = merge(
      existing
        ? ({
            ...existing,
            amount: Number(existing.amount),
            refunded_amount: Number(existing.refunded_amount),
            fees: Number(existing.fees),
          } as Payment)
        : null,
      incoming,
    );
    if (!row) {
      return NextResponse.json({ ok: true, ignored: "older event for a payment that already succeeded" });
    }

    const { error } = await sb.from("payments").upsert(row, { onConflict: "external_id" });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, payment: row.external_id, status: row.status });
  } catch (err) {
    // A 500 makes Whop retry, which is what we want for temporary database problems.
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
