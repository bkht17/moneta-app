import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getLang } from "../i18n";
import { api } from "./api";
import type {
  Bank,
  BankAccount,
  Coverage,
  Flag,
  FeaturedNews,
  MarketHistory,
  MarketRange,
  Markets,
  News,
  ActivityStats,
  Overview,
  PassStatus,
  Resolution,
  Review,
  StatementImport,
} from "./types";

export const keys = {
  accounts: ["accounts"] as const,
  reviews: ["reviews"] as const,
  review: (id: string) => ["reviews", id] as const,
  coverage: (id: string) => ["reviews", id, "coverage"] as const,
  flags: (id: string) => ["reviews", id, "flags"] as const,
  overview: (id: string) => ["reviews", id, "overview"] as const,
  categories: ["categories"] as const,
  pass: ["pass"] as const,
  activity: (days: number) => ["stats", "activity", days] as const,
  // The language is part of the key: switching back to a language shows its news at once.
  news: (lang: string) => ["news", lang] as const,
  featuredNews: (lang: string) => ["news", "featured", lang] as const,
  yahooNews: ["news", "yahoo"] as const,
  markets: ["markets"] as const,
  marketHistory: (id: string, range: MarketRange) => ["markets", id, range] as const,
};

export function useAccounts() {
  return useQuery({
    queryKey: keys.accounts,
    queryFn: async () => (await api.get<BankAccount[]>("/accounts/")).data,
  });
}

export function useCreateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { bank: Bank; label: string }) =>
      (await api.post<BankAccount>("/accounts/", body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.accounts }),
  });
}

export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/accounts/${id}/`),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useReviews() {
  return useQuery({
    queryKey: keys.reviews,
    queryFn: async () => (await api.get<Review[]>("/reviews/")).data,
  });
}

export function useReview(id: string) {
  return useQuery({
    queryKey: keys.review(id),
    queryFn: async () => (await api.get<Review>(`/reviews/${id}/`)).data,
  });
}

export function useCreateReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { month: string; budget_kzt: number; accounts: string[] }) =>
      (await api.post<Review>("/reviews/", body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.reviews }),
  });
}

export function useDeleteReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/reviews/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.reviews }),
  });
}

export function useUpdateReview(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<Pick<Review, "budget_kzt" | "accounts" | "month">>) =>
      (await api.patch<Review>(`/reviews/${id}/`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.review(id) }),
  });
}

export function useCoverage(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.coverage(id),
    queryFn: async () => (await api.get<Coverage>(`/reviews/${id}/coverage/`)).data,
    enabled,
  });
}

export function useUploadStatement(reviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ account, file }: { account: string; file: File }) => {
      const form = new FormData();
      form.append("account", account);
      form.append("file", file);
      return (await api.post<StatementImport>(`/reviews/${reviewId}/statements/`, form)).data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.coverage(reviewId) }),
  });
}

export function useSubmitReview(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      cash_kzt: string;
      later_cash_kzt?: string;
      later_cash_until?: string | null;
    }) => (await api.post<Review>(`/reviews/${id}/submit/`, body)).data,
    onSuccess: (review) => {
      qc.setQueryData(keys.review(id), review);
      qc.invalidateQueries({ queryKey: keys.flags(id) });
      qc.invalidateQueries({ queryKey: keys.reviews });
    },
  });
}

export function useReopenReview(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post<Review>(`/reviews/${id}/reopen/`)).data,
    onSuccess: (review) => qc.setQueryData(keys.review(id), review),
  });
}

export function useFlags(id: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.flags(id),
    queryFn: async () => (await api.get<Flag[]>(`/reviews/${id}/flags/`)).data,
    enabled,
  });
}

export function useResolveFlag(reviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ flag, resolution }: { flag: string; resolution: Resolution }) =>
      (await api.post(`/flags/${flag}/resolve/`, { resolution })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.review(reviewId) });
      qc.invalidateQueries({ queryKey: keys.flags(reviewId) });
      qc.invalidateQueries({ queryKey: keys.reviews });
    },
  });
}

export function useOverview(id: string | undefined) {
  return useQuery({
    queryKey: keys.overview(id ?? "none"),
    queryFn: async () => (await api.get<Overview>(`/reviews/${id}/overview/`)).data,
    enabled: Boolean(id),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: keys.categories,
    queryFn: async () => (await api.get<string[]>("/categories/")).data,
    staleTime: Infinity,
  });
}

export function useSetCategory(reviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, category }: { id: string; category: string }) =>
      (await api.patch(`/transactions/${id}/`, { category })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.overview(reviewId) }),
  });
}

export function useSetOwnTransfer(reviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, own }: { id: string; own: boolean }) =>
      (await api.post(`/transactions/${id}/own-transfer/`, { own })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.overview(reviewId) }),
  });
}

/**
 * Finance headlines, fetched by the backend and cached there for about 30 minutes. One
 * query serves the News page and the short blocks, which show its first few items.
 */
export function useNews() {
  return useQuery({
    queryKey: keys.news(getLang()),
    queryFn: async () => (await api.get<News>("/news/", { params: { limit: 40 } })).data,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

/** A few recent headlines with a picture for the Overview (cached on the backend too). */
export function useFeaturedNews() {
  return useQuery({
    queryKey: keys.featuredNews(getLang()),
    queryFn: async () => (await api.get<FeaturedNews>("/news/featured/", { params: { limit: 3 } })).data,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

/** Market news from Yahoo Finance, in English whatever the app language. */
export function useYahooNews(enabled = true) {
  return useQuery({
    queryKey: keys.yahooNews,
    queryFn: async () => (await api.get<News>("/news/yahoo/", { params: { limit: 20 } })).data,
    enabled,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

/** Prices from Yahoo Finance; the backend caches them for about 10 minutes. */
export function useMarkets(enabled = true) {
  return useQuery({
    queryKey: keys.markets,
    queryFn: async () => (await api.get<Markets>("/markets/")).data,
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

/** Closing prices of one instrument over a period, for the large chart. */
export function useMarketHistory(id: string, range: MarketRange) {
  return useQuery({
    queryKey: keys.marketHistory(id, range),
    queryFn: async () =>
      (await api.get<MarketHistory>(`/markets/${id}/history/`, { params: { range } })).data,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
    retry: 1,
  });
}

export type ClientEvent = "category_detail_opened" | "learn_card_opened" | "learn_video_played" | "news_opened";

/** A10-P04: product analytics. Fire and forget: a failed event never blocks the UI. */
export function logEvent(name: ClientEvent, reviewId: string | null, properties: Record<string, unknown> = {}) {
  api.post("/events/", { name, review: reviewId, properties }).catch(() => undefined);
}

/** A13 TH-03: the Semester Pass reservation (no payment). */
export function usePass() {
  return useQuery({
    queryKey: keys.pass,
    queryFn: async () => (await api.get<PassStatus>("/pass/")).data,
  });
}

export function useReservePass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post<PassStatus>("/pass/")).data,
    onSuccess: (data) => qc.setQueryData(keys.pass, data),
  });
}

export function useCancelPass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.delete<PassStatus>("/pass/")).data,
    onSuccess: (data) => qc.setQueryData(keys.pass, data),
  });
}

/** DAU/MAU for the team's activity page (staff only). */
export function useActivityStats(days: number) {
  return useQuery({
    queryKey: keys.activity(days),
    queryFn: async () => (await api.get<ActivityStats>("/stats/activity/", { params: { days } })).data,
  });
}

