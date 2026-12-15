import type { AdSpend, Payment } from "./types";
import { addDays, todayUTC } from "./metrics";

// Small seeded random number generator so the sample data looks the same on every run.
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CAMPAIGNS = [
  { name: "meta_cold_webinar", platform: "meta", baseSpend: 260, cpa: 46, refundRate: 0.07 },
  { name: "meta_retargeting", platform: "meta", baseSpend: 90, cpa: 21, refundRate: 0.04 },
  { name: "google_search", platform: "google", baseSpend: 140, cpa: 30, refundRate: 0.05 },
  { name: "tiktok_ugc", platform: "tiktok", baseSpend: 120, cpa: 74, refundRate: 0.15 },
  { name: "youtube_creator", platform: "youtube", baseSpend: 80, cpa: 52, refundRate: 0.08 },
];

const PRODUCTS = [
  { name: "Community Membership", price: 29, weight: 0.4 },
  { name: "Starter Course", price: 97, weight: 0.45 },
  { name: "Coaching Program", price: 297, weight: 0.15 },
];

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface SampleData {
  payments: Payment[];
  adSpend: AdSpend[];
}

let cache: SampleData | null = null;

export function generateSample(days = 200): SampleData {
  if (cache) return cache;

  const rand = mulberry32(20261214);
  const payments: Payment[] = [];
  const adSpend: AdSpend[] = [];
  const today = todayUTC();
  const now = Date.now();
  let counter = 0;

  const pickProduct = () => {
    const roll = rand();
    let acc = 0;
    for (const p of PRODUCTS) {
      acc += p.weight;
      if (roll <= acc) return p;
    }
    return PRODUCTS[PRODUCTS.length - 1];
  };

  const makePayment = (date: string, campaign: string | null, refundRate: number) => {
    const product = pickProduct();
    const dayStart = new Date(`${date}T00:00:00Z`).getTime();
    const span = date === today ? Math.max(60_000, now - dayStart) : 86_400_000;
    const occurred = new Date(dayStart + rand() * span).toISOString();
    counter += 1;

    const roll = rand();
    let status: Payment["status"] = "succeeded";
    let refunded = 0;
    let fees = r2(product.price * 0.032 + 0.3);

    if (roll < 0.05) {
      status = "failed";
      fees = 0;
    } else if (date === today && roll < 0.07) {
      status = "pending";
      fees = 0;
    } else if (rand() < refundRate) {
      if (rand() < 0.6) {
        status = "refunded";
        refunded = product.price;
      } else {
        status = "partially_refunded";
        refunded = r2(product.price / 2);
      }
    }

    payments.push({
      external_id: `sample_${date}_${counter}`,
      occurred_at: occurred,
      amount: product.price,
      refunded_amount: refunded,
      fees,
      status,
      campaign,
      product: product.name,
      source: "sample",
    });
  };

  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weekendFactor = weekday === 0 || weekday === 6 ? 0.85 : 1;
    const trend = 1 + (days - i) * 0.0012;

    for (const c of CAMPAIGNS) {
      const spend = r2(c.baseSpend * (0.75 + rand() * 0.5) * weekendFactor * trend);
      adSpend.push({ spend_date: date, platform: c.platform, campaign: c.name, spend });

      const expected = (spend / c.cpa) * (0.8 + rand() * 0.4);
      const orders = Math.max(0, Math.round(expected + (rand() - 0.5) * 1.5));
      for (let k = 0; k < orders; k++) makePayment(date, c.name, c.refundRate);
    }

    // Orders that came from no tracked ad (organic, email, word of mouth).
    const organic = 3 + Math.floor(rand() * 7);
    for (let k = 0; k < organic; k++) makePayment(date, null, 0.04);
  }

  cache = { payments, adSpend };
  return cache;
}
