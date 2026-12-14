export type Bank = "kaspi" | "halyk";

export interface User {
  id: string;
  email: string;
  full_name: string;
  /** A new email waiting for confirmation from the link sent to it (A10-P07). */
  pending_email: string;
  date_joined: string;
  /** Team members who may open the activity page. */
  is_staff: boolean;
}

export interface BankAccount {
  id: string;
  bank: Bank;
  label: string;
  last4: string;
  created_at: string;
}

export type ReviewStatus = "draft" | "needs_confirmation" | "complete";

export interface Review {
  id: string;
  month: string;
  budget_kzt: number;
  accounts: string[];
  status: ReviewStatus;
  cutoff_date: string | null;
  cash_kzt: number | null;
  later_cash_kzt: number | null;
  later_cash_until: string | null;
  created_at: string;
  intake_completed_at: string | null;
  completed_at: string | null;
  open_flags: number;
  sources: ReviewSource[];
}

export interface ReviewSource {
  id: string;
  label: string;
  bank: Bank;
  last4: string;
  statements: { file_name: string; period_start: string; period_end: string }[];
}

export interface StatementImport {
  id: string;
  account: string;
  period_start: string;
  period_end: string;
  file_name: string;
  row_count: number;
  new_rows: number;
  layout: string;
  imported_at: string;
}

export interface ApiError {
  code: string;
  message: string;
  account?: string;
}

export interface AccountCoverage {
  id: string;
  label: string;
  bank: Bank;
  covered_until: string | null;
  starts_late_on: string | null;
  gap_after: string | null;
  statements: StatementImport[];
}

export interface Coverage {
  cutoff: string | null;
  errors: ApiError[];
  accounts: AccountCoverage[];
}

export interface FlagTransaction {
  id: string;
  booked_on: string;
  amount: number;
  description: string;
  operation: string;
  account_label: string;
}

export type FlagType = "possible_duplicate" | "possible_own_transfer";
export type Resolution = "keep_both" | "same_purchase" | "own_transfer" | "not_own_transfer";

export interface Flag {
  id: string;
  type: FlagType;
  first: FlagTransaction;
  second: FlagTransaction;
  resolution: Resolution | "";
  resolved_at: string | null;
}

export type TxKind =
  | "purchase"
  | "income"
  | "transfer_out"
  | "transfer_in"
  | "own_transfer"
  | "withdrawal"
  | "refund"
  | "loan";

export interface OverviewTransaction {
  id: string;
  date: string;
  amount: number;
  description: string;
  operation: string;
  kind: TxKind;
  category: string;
  category_editable: boolean;
  excluded_reason: string;
  /** "mark" for a transfer that can be marked as own, "unmark" to undo, null otherwise. */
  own_transfer_toggle: "mark" | "unmark" | null;
  account: { id: string; label: string };
}

export interface Overview {
  review_id: string;
  month: string;
  period: { start: string; end: string };
  is_current: boolean;
  budget: number;
  spending: number;
  remaining: number;
  incoming: number;
  income: number;
  own_transfers: number;
  own_transfer_count: number;
  refunds: number;
  withdrawals: number;
  /** Money borrowed: incoming, but not income or spending (A7). */
  loans: number;
  cash: { amount: number | null; until: string };
  categories: { name: string; amount: number }[];
  daily: { date: string; amount: number }[];
  accounts: {
    id: string;
    label: string;
    bank: Bank;
    last4: string;
    covered_until: string | null;
  }[];
  transactions: OverviewTransaction[];
  outside: {
    from: string;
    until: string | null;
    month_end: string;
    transactions: OverviewTransaction[];
    bank_spending: number;
    cash: number | null;
  };
}

/** A finance headline from a public news source: title, source, time and link only. */
export type NewsLang = "en" | "kk" | "ru";

export interface NewsItem {
  id: string;
  title: string;
  source: string;
  published_at: string | null;
  url: string;
  /** Language the headline is written in; Kazakh lists are topped up with Russian. */
  lang: NewsLang;
  /** World market headlines (Yahoo Finance): a 140×140 preview on s.yimg.com, if any. */
  image?: string | null;
}

/** A recent headline with a picture and a one-line summary, for the Overview. */
export interface FeaturedNewsItem extends NewsItem {
  published_at: string;
  summary: string;
  /** Thumbnail on www.bing.com, 640×360. */
  image: string;
}

export interface FeaturedNews {
  items: FeaturedNewsItem[];
  available: boolean;
  fetched_at: string;
  /** The app language the news was picked for. */
  lang: NewsLang;
}

export interface News {
  lang: NewsLang;
  items: NewsItem[];
  /** false when the news feed couldn't be read; items is then empty. */
  available: boolean;
  fetched_at: string;
}

/** Yahoo Finance: price of one instrument with the last month as a sparkline. */
export type MarketGroupId = "fx" | "crypto" | "kz" | "world";
export type MarketRange = "5d" | "1mo" | "6mo" | "1y" | "5y";

export interface MarketItem {
  /** MONETA's own id (usd, btc, kspi…); the label comes from markets.name.<id>. */
  id: string;
  symbol: string;
  /** KZT, USD, GBp… as Yahoo gives it. Currencies to the tenge are in KZT. */
  currency: string;
  price: number;
  change: number | null;
  change_pct: number | null;
  /** The price in tenge, for anything priced in dollars. */
  price_kzt: number | null;
  /** An index (S&P 500, Nasdaq): in points, not money. */
  index: boolean;
  spark: number[];
}

export interface Markets {
  usd_kzt: number | null;
  groups: { id: MarketGroupId; items: MarketItem[] }[];
  available: boolean;
  /** true when Yahoo didn't answer and the last good copy is shown. */
  stale?: boolean;
  fetched_at: string;
}

export interface MarketHistory {
  id: string;
  range: MarketRange;
  currency: string;
  points: { t: string; close: number }[];
  available: boolean;
  fetched_at: string;
}

/** A13 TH-03: the student's Semester Pass reservation. No payment exists yet. */
export interface PassStatus {
  reserved: boolean;
  reserved_at: string | null;
  price_kzt: number;
}

/** One day of DAU/MAU. dau_demo: active only through generated demo purchases. */
export interface ActivityDayStats {
  day: string;
  dau_app: number;
  dau_demo: number;
  dau: number;
  mau_app: number;
  mau: number;
  signups: number;
}

export interface ActivityStats {
  days: ActivityDayStats[];
  today: ActivityDayStats;
  stickiness: number;
  demo_accounts: number;
}
