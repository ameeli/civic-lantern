import { cache } from "react";
import { apiFetch, apiFetchOrNull } from "./client";
import type {
  CandidateSpending,
  CandidateSpendingList,
  CandidateSpendingParams,
  DataFreshness,
  ElectionSpending,
  OfficeCode,
} from "@/types/spending";

export const listElectionSpending = () => {
  return apiFetch<ElectionSpending[]>("/election-spending");
};

/* Cycles where every spending ingestor has succeeded, newest first. */
export const listReadyCycles = () => {
  return apiFetch<number[]>("/election-spending/cycles");
};

/* A cycle's headline totals, or null when the backend has no summary for it (404). */
export const getElectionSpendingByCycle = cache((cycle: number) => {
  return apiFetchOrNull<ElectionSpending>(`/election-spending/${cycle}`);
});

/* When a cycle's spending data was last refreshed from the FEC. */
export const getElectionSpendingFreshness = async (cycle: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("FEC freshness lookup timed out")),
      2000,
    );
  });

  try {
    return await Promise.race([
      apiFetch<DataFreshness>(`/election-spending/${cycle}/freshness`),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
};

export const listCandidatesSpending = (
  params: CandidateSpendingParams = {},
) => {
  const query = new URLSearchParams();
  if (params.cycle !== undefined) query.set("cycle", String(params.cycle));
  if (params.limit !== undefined) query.set("limit", String(params.limit));
  if (params.offset !== undefined) query.set("offset", String(params.offset));
  if (params.sort_by !== undefined) query.set("sort_by", params.sort_by);
  if (params.order !== undefined) query.set("order", params.order);
  if (params.office !== undefined) query.set("office", params.office);
  const qs = query.toString();
  return apiFetch<CandidateSpendingList>(
    `/candidate-spending${qs ? `?${qs}` : ""}`,
  );
};

/*
Fetches every positive-spending candidate for one office, paginating until complete. 
Pages are cached separately, so drop any candidate repeated across them.
 */
export const fetchAllCandidatesForOffice = async (
  cycle: number,
  office: OfficeCode,
): Promise<CandidateSpending[]> => {
  const limit = 1000;
  const byId = new Map<string, CandidateSpending>();
  let offset = 0;

  while (true) {
    const { items, total_count } = await listCandidatesSpending({
      cycle,
      office,
      sort_by: "total_spending",
      order: "desc",
      limit,
      offset,
    });
    for (const item of items) {
      if (!byId.has(item.candidate_id)) byId.set(item.candidate_id, item);
    }
    offset += items.length;
    if (items.length === 0 || offset >= total_count) break;
  }

  return [...byId.values()];
};
