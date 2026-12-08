import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/shared/ui/PageHeader";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { api } from "@/shared/api/client";
import { useApiError } from "@/shared/hooks/useApiError";
import {
  buttonClassName,
  Card,
  CardSkeleton,
  EmptyState,
  Input,
  ProgressBar,
  Select,
  Tabs,
} from "@/shared/ui";
import type { Course, Enrollment, Paginated } from "@/shared/types/api";

type Tab = "catalog" | "forYou";

interface RecommendedCourse {
  course: Course;
  reason_code: string;
  reason_data: Record<string, unknown>;
}

/** Every page of the catalogue: "all courses" has to mean all of them. */
async function fetchCatalogue(search: string, level: string): Promise<Course[]> {
  const all: Course[] = [];
  for (let page = 1; ; page += 1) {
    const params = new URLSearchParams({
      page: String(page),
      page_size: "100",
      ordering: "-published_at",
    });
    if (search) params.set("search", search);
    if (level) params.set("level", level);
    const { data } = await api.get<Paginated<Course>>(`/learning/courses/?${params}`);
    all.push(...data.results);
    if (!data.next) return all;
  }
}

export default function CoursesPage() {
  const { t } = useTranslation();
  const describeError = useApiError();
  const [tab, setTab] = useState<Tab>("catalog");
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");

  const courses = useQuery({
    queryKey: ["courses", search, level],
    queryFn: () => fetchCatalogue(search, level),
    enabled: tab === "catalog",
  });

  const enrollments = useQuery({
    queryKey: ["my-enrollments"],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Enrollment>>(
        "/learning/my/enrollments/?page_size=50",
      );
      return data.results;
    },
    enabled: tab === "forYou",
  });

  const recommended = useQuery({
    queryKey: ["courses", "recommended"],
    queryFn: async () => {
      const { data } = await api.get<RecommendedCourse[]>(
        "/learning/courses/recommended/",
      );
      return data;
    },
    // A profession changed a moment ago has to show here at once.
    staleTime: 0,
    enabled: tab === "forYou",
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("courses.title")}
        subtitle={t("courses.subtitle")}
      />

      <Tabs<Tab>
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "catalog", label: t("courses.catalog") },
          { key: "forYou", label: t("courses.forYou") },
        ]}
      />

      {tab === "catalog" && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                id="course-search"
                placeholder={t("common.search")}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <Select
              id="course-level"
              value={level}
              onChange={(event) => setLevel(event.target.value)}
            >
              <option value="">{t("common.all")}</option>
              <option value="BEGINNER">{t("courses.level_BEGINNER")}</option>
              <option value="INTERMEDIATE">{t("courses.level_INTERMEDIATE")}</option>
              <option value="ADVANCED">{t("courses.level_ADVANCED")}</option>
            </Select>
          </div>

          {courses.isLoading && <CardSkeleton rows={4} />}
          {!courses.isLoading && (courses.data?.length ?? 0) === 0 && (
            /* Two different facts, and only one of them is the student's to
               undo. A filter that matched nothing is theirs; a catalogue
               with nothing in it is not, and telling them to widen filters
               they never set sends them looking for a mistake of their own. */
            <EmptyState
              title={search || level ? t("courses.empty") : t("courses.emptyCatalog")}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {courses.data?.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </>
      )}

      {tab === "forYou" && (
        <>
          {/* Courses already under way come first: the next step in one of
              them is a better suggestion than anything new. */}
          {(enrollments.data?.length ?? 0) > 0 && (
            <section className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold text-ink-900">
                {t("courses.myCourses")}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {enrollments.data?.map((enrollment) => (
                  <CourseCard
                    key={enrollment.id}
                    course={enrollment.course_detail}
                    progress={enrollment.progress}
                    status={enrollment.status}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold text-ink-900">
                {t("courses.recommended")}
              </h2>
              <p className="mt-1 text-sm text-ink-500">{t("courses.recommendedHint")}</p>
            </div>

            {recommended.isLoading && <CardSkeleton rows={4} />}
            {recommended.isError && (
              <EmptyState title={describeError(recommended.error)} />
            )}
            {recommended.data?.length === 0 && (
              <EmptyState
                title={t("courses.recommendedEmpty")}
                description={t("courses.recommendedEmptyHint")}
                action={
                  <Link to="/student/career" className={buttonClassName()}>
                    {t("dashboard.chooseTarget")}
                  </Link>
                }
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {recommended.data?.map(({ course, reason_code, reason_data }) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  reason={t(`assistant.note.${reason_code}`, {
                    ...reason_data,
                    skills: Array.isArray(reason_data.skills)
                      ? reason_data.skills.slice(0, 3).join(", ")
                      : "",
                    defaultValue: "",
                  })}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function CourseCard({
  course,
  progress,
  status,
  reason,
}: {
  course: Course;
  /** Why it was picked for this learner; stands in for the list of skills. */
  reason?: string;
  progress?: number;
  status?: string;
}) {
  const { t } = useTranslation();
  const currentProgress = progress ?? course.my_enrollment?.progress;
  const currentStatus = status ?? course.my_enrollment?.status;

  const external = Boolean(course.external_url);

  return (
    <CourseLink course={course}>
      {/*
        The card carried six chips: a level, a certificate star, three skills
        and an overflow count — plus the words "opens on Coursera" repeated
        under every one of them. Nine cards made a paint chart of twenty-seven
        pills saying things that are the same on most of them.

        What is left is what differs between two cards: the title, what it is
        about, which skills it teaches, and the one figure worth comparing.
        Everything else is one quiet line. The arrow is the only mark, and it
        says the one thing the learner cannot otherwise know before clicking —
        that this link leaves the platform.
      */}
      <Card className="glass-lift flex h-full flex-col">
        <h3 className="leading-snug font-semibold text-ink-900">
          {course.title}
          {external && (
            <span aria-hidden className="ml-1.5 text-ink-500">
              ↗
            </span>
          )}
          {course.is_certified && (
            <>
              <span aria-hidden className="ml-1.5 text-accent-solid">
                ★
              </span>
              <span className="sr-only">{t("courses.certificate")}</span>
            </>
          )}
        </h3>

        <p className="mt-1.5 line-clamp-2 text-sm text-ink-500">
          {course.summary}
        </p>

        {reason && <p className="mt-2 text-sm text-brand-700">{reason}</p>}

        {!reason && course.skills.length > 0 && (
          <p className="mt-2 truncate text-xs text-ink-500">
            {course.skills.map((skill) => skill.name).join(" · ")}
          </p>
        )}

        <div className="mt-auto pt-4">
          {currentProgress !== undefined && currentStatus !== undefined && (
            <div className="mb-2">
              <ProgressBar
                value={currentProgress}
                showLabel
                size="sm"
                tone={currentStatus === "COMPLETED" ? "success" : "brand"}
              />
            </div>
          )}
          <div className="flex items-baseline justify-between gap-3 text-xs text-ink-500">
            <span className="truncate">
              {[t(`courses.level_${course.level}`), course.provider_name]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {course.duration_minutes > 0 && (
              <span className="shrink-0 tabular-nums">
                {t("common.minutes", { count: course.duration_minutes })}
              </span>
            )}
          </div>
        </div>
      </Card>
    </CourseLink>
  );
}

/**
 * A course taken on the partner's site opens there, in a new tab, so the
 * platform is still where the learner left it when they come back. Every
 * other course opens its page here.
 */
function CourseLink({ course, children }: { course: Course; children: ReactNode }) {
  const { t } = useTranslation();
  if (course.external_url) {
    return (
      <a
        href={course.external_url}
        target="_blank"
        rel="noreferrer noopener"
        className="block"
        aria-label={`${course.title} — ${t("courses.opensOn", { name: course.external_platform || course.provider_name })}`}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={`/student/courses/${course.id}`} className="block">
      {children}
    </Link>
  );
}
