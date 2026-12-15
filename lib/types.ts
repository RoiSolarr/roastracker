export type PaymentStatus =
  | "succeeded"
  | "refunded"
  | "partially_refunded"
  | "failed"
  | "pending"
  | "canceled";

export interface Payment {
  external_id: string;
  occurred_at: string; // ISO timestamp, UTC
  amount: number; // gross amount charged, USD
  refunded_amount: number;
  fees: number;
  status: PaymentStatus;
  campaign: string | null;
  product: string | null;
  source: string;
}

export interface AdSpend {
  spend_date: string; // YYYY-MM-DD, UTC
  platform: string;
  campaign: string;
  spend: number;
}

export interface DayPoint {
  date: string;
  spend: number;
  revenue: number;
  cash: number;
}

export interface CampaignRow {
  campaign: string;
  platform: string;
  spend: number;
  orders: number;
  revenue: number;
  refunds: number;
  fees: number;
  cash: number;
  roas: number | null;
  cashRoas: number | null;
  cpa: number | null;
  refundRate: number;
}

export interface Totals {
  spend: number;
  revenue: number;
  refunds: number;
  fees: number;
  cash: number;
  orders: number;
  failedCount: number;
  failedAmount: number;
  roas: number | null;
  cashRoas: number | null;
  net: number;
  attributedShare: number; // 0 to 100
}

export interface Metrics {
  from: string;
  to: string;
  totals: Totals;
  campaigns: CampaignRow[];
  daily: DayPoint[];
}
