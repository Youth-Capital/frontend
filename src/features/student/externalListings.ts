import type { ExternalVacancy } from "@/shared/types/api";

/**
 * A listing that sets a condition on who the person is, not on what they can do.
 *
 * The part-time work collected from outside boards is copied as it was
 * written, and several of those notes say "только девушки" or "18–28 лет".
 * Nobody can work towards being a different age, so those are not
 * requirements a student can act on — they are grounds this platform will
 * not pass along, and the list leaves them out.
 *
 * Matching on text because that is the only place the condition exists: it
 * is written into the title, the schedule or the note, never into a field of
 * its own. The patterns are deliberately narrow. An age needs its unit word
 * — "лет", "yosh" — and the bare "18+" form refuses a currency after it, so
 * "2–8 млн" and "500 тыс – 3 млн" are pay, not people. Measured against the
 * 56 listings collected so far: nine hidden, four for age and five for
 * gender, and nothing hidden that should not be.
 *
 * Where this really belongs is the import, which reads each listing once
 * instead of on every render, and which could ask a person about the ones it
 * is unsure of. Here until that exists.
 */
const AGE =
  /\d{2}\s*[-–—]\s*\d{2}\s*(?:лет|год|yosh|yil)|\bдо\s+\d{2}\s+лет|\bот\s+\d{2}\s+лет|\bвозраст\b|\byoshdan\b|\byoshgacha\b|(?:^|[^\d.,])(?:1[6-9]|[2-5]\d)\s*\+(?!\s*(?:млн|тыс|ming|mln|so|сум|sum))/i;

const GENDER =
  /девушк|парн|женщин|мужчин|qizlar|yigitlar|ayollar|erkaklar|\bgirls\b|\bboys\b|\bfemale\b|\bmale\b/i;

export function restrictsByPerson(vacancy: ExternalVacancy): boolean {
  const written = [vacancy.title, vacancy.schedule, vacancy.pay, vacancy.note]
    .filter(Boolean)
    .join(" ");
  return AGE.test(written) || GENDER.test(written);
}

const INTERNSHIP = /стаж[её]р|стажиров|\bintern|amaliyot/i;
const FULL_DAY = /(?<!не)полный день/i;
const PART_DAY =
  /неполн|полдня|полставки|полсмен|свободн|гибк|согласу|после уч[её]бы|в неделю|в день|расписани|подработ/i;
const HOURS = /(\d{1,2})(?::(\d{2}))?\s*[–-]\s*(\d{1,2})(?::(\d{2}))?/g;

/**
 * The employment types a listing can be found under, read from its wording.
 *
 * A board's posting has no such field, only a schedule somebody typed. When it
 * gives bare hours, seven and a half or more is a full day. One that says
 * nothing usable belongs to no type, and is left out once a type is chosen.
 */
function employmentTypes({ title, note, schedule }: ExternalVacancy): string[] {
  const types: string[] = [];
  if (INTERNSHIP.test(`${title} ${note}`)) types.push("INTERNSHIP");

  let full = FULL_DAY.test(schedule);
  let part = PART_DAY.test(schedule);
  if (!full && !part) {
    for (const [, from, fromMin, to, toMin] of schedule.matchAll(HOURS)) {
      const start = Number(from) + Number(fromMin ?? 0) / 60;
      const end = Number(to) + Number(toMin ?? 0) / 60;
      if ((end - start + 24) % 24 >= 7.5) full = true;
      else part = true;
    }
  }
  if (full) types.push("FULL_TIME");
  if (part) types.push("PART_TIME");
  return types;
}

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
  return !employmentType || employmentTypes(vacancy).includes(employmentType);
}
