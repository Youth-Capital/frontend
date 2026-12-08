import { useQuery } from "@tanstack/react-query";

import { api } from "@/shared/api/client";

/**
 * Whether match percentages mean anything for this learner yet.
 *
 * Until a test or a course is finished there is nothing to measure, and every
 * figure is a zero that reads as a verdict. False while the answer is loading,
 * so a new learner never sees one flash past.
 */
export function useScoresReady(): boolean {
  const { data } = useQuery({
    queryKey: ["match-scores"],
    queryFn: async () => (await api.get<{ ready: boolean }>("/me/match-scores/")).data,
  });
  return data?.ready ?? false;
}
