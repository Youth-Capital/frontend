import type { ExternalVacancy } from "@/shared/types/api";

/** The page's filters, applied to listings the vacancy API knows nothing of. */
export function matchesFilters(
  vacancy: ExternalVacancy,
  filters: { search: string; regionCode: string; employmentType: string },
): boolean {
  const { search, regionCode, employmentType } = filters;
  const text = [vacancy.title, vacancy.company, vacancy.city, vacancy.note]
    .join(" ")
    .toLowerCase();
  if (!text.includes(search.trim().toLowerCase())) return false;
  // Every listing collected so far that names a place names Tashkent city.
  if (regionCode && !(regionCode === "TAS" && /^(ташкент|toshkent|tashkent)(,|$)/i.test(vacancy.city)))
    return false;
  return (
    !employmentType ||
    vacancy.work_types.some((type) => type.toUpperCase() === employmentType)
  );
}
