import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router-dom";

import { api } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useApiError } from "@/shared/hooks/useApiError";
import { Button, FullPageSpinner } from "@/shared/ui";
import { LanguageSwitcher } from "@/shared/ui/LanguageSwitcher";
import { Logo } from "@/shared/ui/Logo";
import { ThemeSwitcher } from "@/shared/ui/ThemeSwitcher";
import type { OrientationAnswer, OrientationState } from "@/shared/types/api";

const KEY = ["orientation"];

/**
 * The orientation survey, for whoever wants to think about a direction.
 *
 * Sign-up no longer stops here: it asks five questions and no more.
 *
 * The server holds the bank, the answers and the position. This page only
 * draws the current question and reports each Back / Continue, so a refreshed
 * tab, a second device or a sign-out and back all reopen on the same question
 * with the same choices still marked.
 */
export default function OrientationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const describeError = useApiError();

  const survey = useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get<OrientationState>("/me/orientation/")).data,
  });

  const [index, setIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<string, OrientationAnswer>>({});
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [error, setError] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Seed local state from the server once; after that this page owns it and
  // the server is told about every step.
  useEffect(() => {
    if (survey.data && index === null) {
      setIndex(survey.data.position);
      setDraft(survey.data.answers ?? {});
    }
  }, [survey.data, index]);

  // Move focus to the new question so a screen reader announces it — but not
  // on first load, where focus belongs at the top of the page.
  useEffect(() => {
    if (moved.current) headingRef.current?.focus({ preventScroll: true });
  }, [index]);

  const save = useMutation({
    mutationFn: async (body: { answers: Record<string, OrientationAnswer>; position: number }) =>
      (await api.patch<OrientationState>("/me/orientation/", body)).data,
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });

  const finish = useMutation({
    mutationFn: async () =>
      (await api.post<OrientationState>("/me/orientation/complete/")).data,
  });

  if (survey.isLoading || (survey.data && index === null)) return <FullPageSpinner />;

  if (survey.isError || !survey.data) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-ink-700">{t("orientation.loadError")}</p>
        <Button onClick={() => void survey.refetch()}>{t("orientation.retry")}</Button>
      </main>
    );
  }

  // Already finished — on this device or another. Nothing to ask again.
  if (survey.data.status === "COMPLETED") return <Navigate to="/student/dashboard" replace />;

  const { questions, total } = survey.data;
  const current = Math.min(index ?? 0, total - 1);
  const question = questions[current];
  const answer = draft[question.id];
  const answered =
    question.kind === "MULTI" ? Array.isArray(answer) && answer.length > 0 : typeof answer === "string";
  const isLast = current === total - 1;
  const busy = save.isPending || finish.isPending;

  const choose = (code: string) => {
    setError("");
    setDraft((previous) => {
      if (question.kind === "SINGLE") return { ...previous, [question.id]: code };
      const selected = Array.isArray(previous[question.id])
        ? (previous[question.id] as string[])
        : [];
      let next: string[];
      if (selected.includes(code)) next = selected.filter((item) => item !== code);
      else if (code === question.exclusive) next = [code];
      else next = [...selected.filter((item) => item !== question.exclusive), code];
      return { ...previous, [question.id]: next };
    });
  };

  const go = (to: number, dir: "forward" | "back") => {
    moved.current = true;
    setDirection(dir);
    setIndex(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onBack = async () => {
    if (current === 0) return;
    setError("");
    try {
      // A changed-but-not-continued answer is kept, so going back loses nothing.
      await save.mutateAsync({
        answers: answered ? { [question.id]: answer } : {},
        position: current - 1,
      });
      go(current - 1, "back");
    } catch (caught) {
      setError(describeError(caught));
    }
  };

  const onContinue = async () => {
    if (!answered) return;
    setError("");
    try {
      await save.mutateAsync({
        answers: { [question.id]: answer },
        position: isLast ? current : current + 1,
      });
      if (!isLast) {
        go(current + 1, "forward");
        return;
      }
      await finish.mutateAsync();
      // The user stub carries `orientation_pending`; refresh it so nothing
      // routes back here, then start the cabinet from a clean cache.
      await refreshUser();
      void queryClient.invalidateQueries();
      navigate("/student/dashboard", { replace: true });
    } catch (caught) {
      setError(describeError(caught));
    }
  };

  const stages = [1, 2].map((stage) => ({
    stage,
    items: questions
      .map((item, position) => ({ ...item, position }))
      .filter((item) => item.stage === stage),
  }));

  return (
    <div className="min-h-dvh">
      <header className="glass-bar border-x-0 border-t-0">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Logo size={36} />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-900">
            {t("orientation.title")}
          </p>
          <ThemeSwitcher />
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 pb-16 sm:pt-10">
        {current === 0 && (
          <p className="mb-6 max-w-[60ch] text-pretty text-ink-600">{t("orientation.subtitle")}</p>
        )}

        {/* Progress: two stages, one segment per question. */}
        <div className="mb-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-semibold text-ink-800" aria-live="polite">
              {t("orientation.progress", { current: current + 1, total })}
            </p>
            <p className="truncate text-xs text-ink-500">
              {t("orientation.stage", { n: question.stage })} ·{" "}
              {t(`orientation.stage${question.stage}`)}
            </p>
          </div>
          <div
            className="mt-2 flex gap-3"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={current + 1}
            aria-label={t("orientation.progress", { current: current + 1, total })}
          >
            {stages.map(({ stage, items }) => (
              <div key={stage} className="flex flex-1 gap-1" style={{ flexGrow: items.length }}>
                {items.map((item) => (
                  <span
                    key={item.id}
                    className={clsx(
                      "h-1.5 flex-1 rounded-full transition-colors duration-300",
                      item.position < current
                        ? "bg-brand-edge"
                        : item.position === current
                          ? "bg-brand-fill"
                          : "bg-ink-200",
                    )}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <section
          key={question.id}
          className={clsx(
            "glass rounded-(--radius-card) p-5 shadow-sm sm:p-8",
            moved.current && (direction === "forward" ? "yk-step-forward" : "yk-step-back"),
          )}
        >
          <fieldset>
            <legend className="contents">
              <span className="text-xs font-semibold tracking-[0.04em] text-brand-700 uppercase">
                {t(`orientation.stage${question.stage}`)}
              </span>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="mt-2 block font-display text-2xl leading-tight font-semibold text-balance text-ink-900 outline-none sm:text-3xl"
              >
                {t(`orientation.q.${question.id}.title`)}
              </h1>
              <span className="mt-2 block text-sm text-ink-500">
                {t(question.kind === "MULTI" ? "orientation.pickMany" : "orientation.pickOne")}
              </span>
            </legend>

            <div
              className={clsx(
                "mt-6 grid gap-3",
                question.kind === "MULTI" ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2",
              )}
            >
              {question.options.map((code) => {
                const on =
                  question.kind === "MULTI"
                    ? Array.isArray(answer) && answer.includes(code)
                    : answer === code;
                return (
                  <label
                    key={code}
                    className={clsx(
                      "group flex min-h-14 cursor-pointer items-center gap-3 rounded-(--radius-tile) border-2 px-4 py-3 select-none",
                      "transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.99]",
                      "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700",
                      on
                        ? "border-brand-edge bg-brand-fill text-on-brand"
                        : "border-ink-200 bg-surface/60 text-ink-800 hover:border-brand-edge",
                    )}
                  >
                    <input
                      type={question.kind === "MULTI" ? "checkbox" : "radio"}
                      name={question.id}
                      value={code}
                      checked={on}
                      disabled={busy}
                      onChange={() => choose(code)}
                      className="sr-only"
                    />
                    <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-medium text-pretty">
                      {t(`orientation.q.${question.id}.opt.${code}`)}
                    </span>
                    <Indicator on={on} multi={question.kind === "MULTI"} />
                  </label>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="mt-5 rounded-(--radius-control) bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="mt-8 flex items-center gap-3">
            <Button
              variant="ghost"
              size="lg"
              onClick={() => void onBack()}
              disabled={current === 0 || busy}
              className="flex-1 sm:flex-none"
            >
              {t("orientation.back")}
            </Button>
            <Button
              size="lg"
              onClick={() => void onContinue()}
              disabled={!answered}
              loading={busy}
              className="min-w-40 flex-[2] sm:ml-auto sm:flex-none"
            >
              {t(isLast ? "orientation.finish" : "orientation.continue")}
            </Button>
          </div>
        </section>

        <p className="mt-5 max-w-[68ch] text-xs leading-relaxed text-pretty text-ink-500">
          {t("orientation.saved")} {t("orientation.note")}
        </p>
      </main>
    </div>
  );
}

/** Radio dot or checkbox tick, drawn so it reads on the pastel fill and off it. */
function Indicator({ on, multi }: { on: boolean; multi: boolean }) {
  return (
    <span
      aria-hidden
      className={clsx(
        "flex h-6 w-6 shrink-0 items-center justify-center border-2 transition-colors duration-150",
        multi ? "rounded-md" : "rounded-full",
        on ? "border-on-brand bg-on-brand text-brand-fill" : "border-ink-400 bg-transparent",
      )}
    >
      {on && (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      )}
    </span>
  );
}
