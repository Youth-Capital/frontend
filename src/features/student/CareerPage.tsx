import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/shared/ui/PageHeader";
import "@/shared/styles/deep.css";
import { useTranslation } from "react-i18next";
import { api } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useApiError } from "@/shared/hooks/useApiError";
import { useScoresReady } from "@/shared/hooks/useScoresReady";
import { scoreTone } from "@/shared/lib/format";
import {
  Button,
  buttonClassName,
  Card,
  CardHeader,
  CardSkeleton,
  DataList,
  DataRow,
  EmptyState,
  Input,
  ProgressBar,
  SectionLabel,
  Select,
} from "@/shared/ui";
import type {
  Paginated,
  Profession,
  SkillGapEntry,
} from "@/shared/types/api";

interface CareerPathResponse {
  profession: string;
  profession_id: string;
  readiness: number;
  required_total: number;
  required_met: number;
  matching_skills: SkillGapEntry[];
  partial_skills: SkillGapEntry[];
  missing_skills: SkillGapEntry[];
  recommended_courses: {
    id: string;
    title: string;
    level: string;
    duration_minutes: number;
    rating: number;
    /** Set for a course taken on the partner's site (Coursera). */
    external_url: string;
    provider_name: string;
  }[];
  related_vacancies: {
    id: string;
    title: string;
    company: string;
    employment_type: string;
  }[];
}

interface ProfessionMatch {
  id: string;
  profession: string;
  profession_name: string;
  score: number;
  missing_skills: SkillGapEntry[];
}

/** A profession the learner wrote in: no requirements, so no skill columns. */
type CustomPathResponse = Pick<
  CareerPathResponse,
  "profession" | "recommended_courses" | "related_vacancies"
>;

/** The select's value for "not in the list"; never sent to the server. */
const WRITE_IN = "write-in";

export default function CareerPage() {
  const { t } = useTranslation();
  const describeError = useApiError();
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const scoresReady = useScoresReady();

  const profile = user?.profile as {
    target_profession_id?: string | null;
    custom_profession?: string;
    orientation_pending?: boolean;
  } | null;
  const targetId = profile?.target_profession_id ?? null;
  const custom = targetId ? "" : (profile?.custom_profession ?? "");

  //: The field is open because they asked for it; a saved profession of their
  //: own keeps it open without this.
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState(custom);
  const [notAName, setNotAName] = useState(false);
  const showField = writing || Boolean(custom);

  const professions = useQuery({
    queryKey: ["professions"],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Profession>>(
        "/taxonomy/professions/?page_size=100",
      );
      return data.results;
    },
  });

  const careerPath = useQuery({
    queryKey: ["career-path", targetId],
    queryFn: async () => {
      const { data } = await api.get<CareerPathResponse>(
        `/taxonomy/professions/${targetId}/career-path/`,
      );
      return data;
    },
    enabled: Boolean(targetId),
  });

  const customPath = useQuery({
    queryKey: ["career-path", "custom", custom],
    queryFn: async () => {
      const { data } = await api.get<CustomPathResponse>("/me/career-path/");
      return data;
    },
    enabled: Boolean(custom),
  });

  const matches = useQuery({
    queryKey: ["profession-matches"],
    queryFn: async () => {
      const { data } = await api.get<ProfessionMatch[]>("/matching/professions/");
      return data;
    },
  });

  const setTarget = useMutation({
    mutationFn: async (
      target: { target_profession: string | null } | { custom_profession: string },
    ) => {
      const { data } = await api.patch<{ custom_profession: string }>(
        "/me/profile/",
        target,
      );
      return data;
    },
    onSuccess: async (saved) => {
      await refreshUser();
      // A name the catalogue already has comes back as that entry, with
      // nothing of its own left to edit.
      setWriting(false);
      setDraft(saved.custom_profession);
      void queryClient.invalidateQueries({ queryKey: ["me", "profile"] });
      void queryClient.invalidateQueries({ queryKey: ["career-path"] });
      void queryClient.invalidateQueries({ queryKey: ["profession-matches"] });
      void queryClient.invalidateQueries({ queryKey: ["student", "dashboard"] });
    },
  });

  const name = draft.trim();
  const catalogueEmpty =
    !professions.isLoading && (professions.data?.length ?? 0) === 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("career.title")}
        subtitle={t("career.subtitle")}
      />

      <Card>
        {/*
          A catalogue with nothing in it is said out loud.

          The professions come from reference data the platform is seeded with,
          and when that seeding has not been run the query answers an empty
          list. The select then showed a single "Not specified" and nothing
          else: the page asked for a choice, offered none, and gave the reader
          no way to tell whether they had misread it or the product was broken.
          Saying which it is costs one line and ends the guessing.
        */}
        {catalogueEmpty ? (
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-ink-800">
              {t("career.catalogueEmpty")}
            </p>
            <p className="text-sm text-ink-600">{t("career.catalogueEmptyHint")}</p>
          </div>
        ) : (
          <Select
            id="target-profession"
            label={t("career.selectProfession")}
            value={showField ? WRITE_IN : (targetId ?? "")}
            onChange={(event) => {
              const { value } = event.target;
              if (value === WRITE_IN) {
                setWriting(true);
                return;
              }
              setWriting(false);
              setTarget.mutate({ target_profession: value || null });
            }}
            disabled={setTarget.isPending || professions.isLoading}
          >
            <option value="">{t("common.notSpecified")}</option>
            {professions.data?.map((profession) => (
              <option key={profession.id} value={profession.id}>
                {profession.name}
              </option>
            ))}
            {/* Last, so arrowing through a closed list reaches every
                profession before it opens the field. */}
            <option value={WRITE_IN}>{custom || t("career.writeIn")}</option>
          </Select>
        )}

        {showField || catalogueEmpty ? (
          <form
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              if (!name || name === custom) return;
              // The server's own rule: at least two letters.
              const readable = (name.match(/\p{L}/gu) ?? []).length >= 2;
              setNotAName(!readable);
              if (readable) setTarget.mutate({ custom_profession: name });
            }}
          >
            <div className="min-w-0 flex-1">
              <Input
                id="custom-profession"
                label={t("career.customLabel")}
                placeholder={t("career.customPlaceholder")}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setNotAName(false);
                }}
                error={notAName ? t("career.customInvalid") : undefined}
                maxLength={120}
                autoComplete="organization-title"
                autoFocus={writing}
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="submit"
                loading={setTarget.isPending}
                disabled={!name || name === custom}
              >
                {t("common.save")}
              </Button>
              {writing && !custom && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setWriting(false);
                    setDraft("");
                    setNotAName(false);
                  }}
                >
                  {t("common.cancel")}
                </Button>
              )}
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="mt-1 min-h-11 text-left text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            {t("career.notInList")}
          </button>
        )}

        {setTarget.isError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {describeError(setTarget.error)}
          </p>
        )}
      </Card>

      {profile?.orientation_pending && (
        <p className="text-sm text-ink-600">
          {t("career.surveyHint")}{" "}
          <Link
            to="/survey"
            className="font-semibold text-brand-700 underline underline-offset-4 hover:no-underline"
          >
            {t("career.surveyLink")}
          </Link>
        </p>
      )}

      {!targetId && !showField && (professions.data?.length ?? 0) > 0 && (
        <EmptyState
          title={t("career.selectProfession")}
          description={t("onboarding.targetProfessionHint")}
        />
      )}

      {targetId && careerPath.isLoading && <CardSkeleton rows={6} />}

      {custom && customPath.isLoading && <CardSkeleton rows={4} />}

      {custom && customPath.data && (
        <>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[68ch] text-sm text-ink-600">
              {t("career.customNote", { profession: custom })}
            </p>
            <Link
              to="/student/plan"
              className={buttonClassName({ className: "shrink-0" })}
            >
              {t("career.makePlan")}
            </Link>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <CoursesCard
              title={t("career.customCourses")}
              courses={customPath.data.recommended_courses}
              emptyTitle={t("career.customNoCourses")}
              emptyAction={
                <EmptyLink to="/student/courses">{t("career.allCourses")}</EmptyLink>
              }
            />
            <VacanciesCard
              vacancies={customPath.data.related_vacancies}
              emptyTitle={t("career.customNoVacancies")}
              emptyAction={
                <EmptyLink to="/student/jobs">{t("career.allVacancies")}</EmptyLink>
              }
            />
          </div>
        </>
      )}

      {targetId && careerPath.data && (
        <>
          {/* The pipeline the prompt asks for: have -> missing -> learn -> apply */}
          <div className="grid gap-4 lg:grid-cols-3">
            <SkillColumn
              title={t("career.haveSkills")}
              entries={careerPath.data.matching_skills}
            />
            <SkillColumn
              title={t("career.partialSkills")}
              entries={careerPath.data.partial_skills}
            />
            <SkillColumn
              title={t("career.missingSkills")}
              entries={careerPath.data.missing_skills}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <CoursesCard
              courses={careerPath.data.recommended_courses}
              emptyTitle={t("courses.emptyCatalog")}
            />
            <VacanciesCard
              vacancies={careerPath.data.related_vacancies}
              emptyTitle={t("jobs.empty")}
            />
          </div>
        </>
      )}

      <Card>
        <CardHeader
          title={t("career.otherProfessions")}
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void matches.refetch()}
              loading={matches.isFetching}
            >
              {t("common.refresh")}
            </Button>
          }
        />
        {!matches.data || matches.data.length === 0 ? (
          <EmptyState title={t("common.none")} />
        ) : (
          <ul className="flex flex-col gap-2">
            {matches.data
              .filter((match) => match.profession !== targetId)
              .slice(0, 6)
              .map((match) => (
                <li
                  key={match.id}
                  className="flex items-center gap-3 rounded-xl border border-ink-200 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-800">
                      {match.profession_name}
                    </p>
                    {scoresReady && (
                      <div className="mt-1.5">
                        <ProgressBar
                          value={match.score}
                          tone={scoreTone(match.score)}
                          size="sm"
                        />
                      </div>
                    )}
                  </div>
                  {scoresReady && (
                    <span className="w-12 shrink-0 text-right text-sm font-semibold tabular-nums text-ink-700">
                      {match.score}%
                    </span>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setTarget.mutate({ target_profession: match.profession })
                    }
                  >
                    {/* There is nothing to change until something has been
                        chosen, and every card offering to change it read as
                        if a choice had already been made somewhere. */}
                    {t(targetId ? "career.changeProfession" : "career.chooseProfession")}
                  </Button>
                </li>
              ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function EmptyLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

interface EmptyProps {
  emptyTitle: string;
  emptyAction?: ReactNode;
}

function CoursesCard({
  title,
  courses,
  emptyTitle,
  emptyAction,
}: EmptyProps & {
  title?: string;
  courses: CareerPathResponse["recommended_courses"];
}) {
  const { t } = useTranslation();

  return (
    <Card className="self-start">
      <SectionLabel>{title ?? t("career.recommendedCourses")}</SectionLabel>
      {courses.length === 0 ? (
        <EmptyState title={emptyTitle} action={emptyAction} />
      ) : (
        <DataList>
          {courses.map((course) => (
            <DataRow
              key={course.id}
              title={
                course.external_url ? (
                  <>
                    {course.title}
                    <span aria-hidden className="ml-1.5 text-ink-500">
                      ↗
                    </span>
                  </>
                ) : (
                  course.title
                )
              }
              meta={[
                t(`courses.level_${course.level}`),
                course.external_url ? course.provider_name : null,
                course.duration_minutes > 0
                  ? t("common.minutes", {
                      count: course.duration_minutes,
                    })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              /* The rating is the one figure worth comparing down a
                 list of courses; an external one has none of ours. */
              value={
                course.external_url ? undefined : `★ ${course.rating}`
              }
              to={
                course.external_url
                  ? undefined
                  : `/student/courses/${course.id}`
              }
              href={course.external_url || undefined}
            />
          ))}
        </DataList>
      )}
    </Card>
  );
}

function VacanciesCard({
  vacancies,
  emptyTitle,
  emptyAction,
}: EmptyProps & { vacancies: CareerPathResponse["related_vacancies"] }) {
  const { t } = useTranslation();

  return (
    <Card className="self-start">
      <SectionLabel>{t("career.relatedVacancies")}</SectionLabel>
      {vacancies.length === 0 ? (
        <EmptyState title={emptyTitle} action={emptyAction} />
      ) : (
        <DataList>
          {vacancies.map((vacancy) => (
            <DataRow
              key={vacancy.id}
              title={vacancy.title}
              meta={[
                vacancy.company,
                t(`jobs.type_${vacancy.employment_type}`),
              ]
                .filter(Boolean)
                .join(" · ")}
              to={`/student/jobs/${vacancy.id}`}
            />
          ))}
        </DataList>
      )}
    </Card>
  );
}

function SkillColumn({
  title,
  entries,
}: {
  title: string;
  entries: SkillGapEntry[];
}) {
  const { t } = useTranslation();

  return (
    /*
      Three of these sit side by side, and they used to be three bordered
      panels of bordered rows with a count in a coloured pill — green, amber
      and pink for what is one scale, so the colour said nothing the number did
      not. The heading is now a label, the count rides with it, and the levels
      sit in their own right-aligned column where "0 / 65" can be read down the
      list instead of being found inside a sentence.

      `self-start` is the other half of it: the three columns used to stretch to
      the tallest, so a profession with nothing in the middle band showed a
      half-screen of empty frosted glass.
    */
    <Card className="self-start">
      <SectionLabel count={entries.length}>{title}</SectionLabel>
      {entries.length === 0 ? (
        /* ink-400 measures 3.07:1 on glass — a fill weight, not a text one. */
        <p className="text-sm text-ink-500">{t("common.none")}</p>
      ) : (
        <DataList>
          {entries.map((entry) => (
            <DataRow
              key={entry.skill_id}
              title={entry.skill}
              mark={entry.verified ? "success" : undefined}
              meta={
                entry.requirement === "PREFERRED"
                  ? t("requirement.PREFERRED")
                  : undefined
              }
              value={`${entry.current_level} / ${entry.required_level}`}
            />
          ))}
        </DataList>
      )}
    </Card>
  );
}
