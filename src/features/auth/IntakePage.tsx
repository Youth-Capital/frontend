import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";

import { isOneTap, isReady } from "@/features/intake/answers";
import { QuestionFields } from "@/features/intake/QuestionFields";
import { api } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useApiError } from "@/shared/hooks/useApiError";
import { Button, FullPageSpinner } from "@/shared/ui";
import { LanguageSwitcher } from "@/shared/ui/LanguageSwitcher";
import { Logo } from "@/shared/ui/Logo";
import { ThemeSwitcher } from "@/shared/ui/ThemeSwitcher";
import type {
  IntakeAnswer,
  IntakeOption,
  IntakeQuestion,
  IntakeReason,
  IntakeState,
} from "@/shared/types/api";

const KEY = ["intake"];
const RESULT = "result";
const HEADING = "intake-heading";
/** Long enough to see which option was taken before the next question. */
const TAP_PAUSE = 180;

/**
 * Sign-up's five questions and the three options they end on.
 *
 * The server holds the questions, the branching and the answers, so a closed
 * tab or a second device resumes where the person left off. This page only
 * keeps which question is on screen, and what is marked on it but not sent.
 */
export default function IntakePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const describeError = useApiError();
  const [params] = useSearchParams();

  const [view, setView] = useState<string | null>(params.get("step"));
  const [drafts, setDrafts] = useState<Record<string, IntakeAnswer>>({});
  const [direction, setDirection] = useState<"forward" | "back" | null>(null);
  const [error, setError] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pause = useRef<number | undefined>(undefined);

  const intake = useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get<IntakeState>("/ai/intake/")).data,
  });

  const send = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await api.post<IntakeState>("/ai/intake/", body)).data,
  });

  const data = intake.data;
  const asked = data?.path.find((item) => item.id === view);
  const question = asked ?? data?.path.find((item) => item.id === data.question);
  const shown = question?.id ?? RESULT;

  // Move focus to the new question so a screen reader announces it, but not
  // on first load, where focus belongs at the top of the page.
  useEffect(() => {
    if (direction) headingRef.current?.focus({ preventScroll: true });
  }, [shown, direction]);

  useEffect(() => () => window.clearTimeout(pause.current), []);

  if (intake.isLoading) return <FullPageSpinner />;

  if (!data) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-ink-700">{t("orientation.loadError")}</p>
        <Button onClick={() => void intake.refetch()}>{t("orientation.retry")}</Button>
      </main>
    );
  }

  const position = question ? data.path.indexOf(question) : data.path.length;
  const previous = data.path[position - 1]?.id;
  const step = Math.min(position + 1, data.total);
  const progress = question
    ? t("orientation.progress", { current: step, total: data.total })
    : t("intake.resultStep");

  const go = (to: string, way: "forward" | "back") => {
    window.clearTimeout(pause.current);
    setError("");
    setDirection(way);
    setView(to);
    window.scrollTo({ top: 0 });
  };

  const record = async (body: Record<string, unknown>) => {
    window.clearTimeout(pause.current);
    setError("");
    try {
      const next = await send.mutateAsync({ ...body, question: shown });
      queryClient.setQueryData(KEY, next);
      setDrafts(({ [shown]: _sent, ...rest }) => rest);
      // One step on even where the next is already answered: somebody who
      // went back is reading their way forward again.
      go(next.path[position + 1]?.id ?? RESULT, "forward");
    } catch (caught) {
      setError(describeError(caught));
    }
  };

  const finish = async (pick?: string) => {
    setError("");
    try {
      await send.mutateAsync({ action: "complete", pick });
      // Sign-in routing reads the user, and every list depends on the answers.
      await refreshUser();
      // Not refetched here: asking for a finished intake opens a new one.
      void queryClient.invalidateQueries({ queryKey: KEY, refetchType: "none" });
      void queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== KEY[0] });
      navigate("/student/dashboard", { replace: true });
    } catch (caught) {
      setError(describeError(caught));
    }
  };

  return (
    <div className="min-h-dvh">
      <header className="glass-bar border-x-0 border-t-0">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Logo size={36} />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-900">
            {t("intake.title")}
          </p>
          <ThemeSwitcher />
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 pb-16 sm:pt-10">
        <div className="mb-5">
          <p className="text-sm font-semibold text-ink-800">{progress}</p>
          <div
            className="mt-2 flex gap-1"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={data.total}
            aria-valuenow={step}
            aria-label={progress}
          >
            {Array.from({ length: data.total }, (_, index) => (
              <span
                key={index}
                className={clsx(
                  "h-1.5 flex-1 rounded-full transition-colors duration-300",
                  index < position
                    ? "bg-brand-edge"
                    : index === position
                      ? "bg-brand-fill"
                      : "bg-ink-200",
                )}
              />
            ))}
          </div>
        </div>

        <section
          key={shown}
          className={clsx(
            "glass rounded-(--radius-card) p-5 shadow-sm sm:p-8",
            direction === "forward" && "yk-step-forward",
            direction === "back" && "yk-step-back",
          )}
        >
          <h1
            id={HEADING}
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-2xl leading-tight font-semibold text-balance text-ink-900 outline-none sm:text-3xl"
          >
            {question ? t(`intake.q.${question.id}`) : t("intake.resultTitle")}
          </h1>
          {(!question || question.hint) && (
            <p className="mt-2 text-sm text-pretty text-ink-600">
              {question
                ? t(`intake.hint.${question.id}`)
                : t(data.result?.length ? "intake.resultHint" : "intake.resultEmpty")}
            </p>
          )}

          {question ? (
            <QuestionForm
              question={question}
              answer={drafts[shown] ?? data.answers[shown] ?? {}}
              busy={send.isPending}
              error={error}
              onBack={previous ? () => go(previous, "back") : undefined}
              onChange={(answer, tapped) => {
                window.clearTimeout(pause.current);
                setDrafts((before) => ({ ...before, [shown]: answer }));
                if (tapped && isOneTap(question, answer) && isReady(question, answer)) {
                  pause.current = window.setTimeout(
                    () => void record({ action: "answer", value: answer }),
                    TAP_PAUSE,
                  );
                }
              }}
              onSubmit={(value) => void record({ action: "answer", value })}
              onSkip={question.required ? undefined : () => void record({ action: "skip" })}
            />
          ) : (
            <>
              <Options
                options={data.result ?? []}
                busy={send.isPending}
                onPick={(id) => void finish(id)}
              />
              <ErrorNote message={error} />
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  variant="ghost"
                  size="lg"
                  disabled={send.isPending}
                  onClick={() => go(previous, "back")}
                >
                  {t("orientation.back")}
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  disabled={send.isPending}
                  onClick={() => go("primary_goal", "back")}
                >
                  {t("intake.changeGoal")}
                </Button>
                {!data.result?.length && (
                  <Button size="lg" loading={send.isPending} onClick={() => void finish()}>
                    {t("orientation.finish")}
                  </Button>
                )}
              </div>
            </>
          )}
        </section>

        <p className="mt-5 text-xs leading-relaxed text-ink-500">{t("orientation.saved")}</p>
      </main>
    </div>
  );
}

function QuestionForm({
  question,
  answer,
  busy,
  error,
  onBack,
  onChange,
  onSubmit,
  onSkip,
}: {
  question: IntakeQuestion;
  answer: IntakeAnswer;
  busy: boolean;
  error: string;
  onBack?: () => void;
  onChange: (answer: IntakeAnswer, tapped: boolean) => void;
  onSubmit: (answer: IntakeAnswer) => void;
  onSkip?: () => void;
}) {
  const { t } = useTranslation();
  const ready = isReady(question, answer);

  return (
    // A form, so that Enter in a text field continues.
    <form
      className="mt-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !busy) onSubmit(answer);
      }}
    >
      <QuestionFields
        question={question}
        answer={answer}
        disabled={busy}
        headingId={HEADING}
        onChange={onChange}
      />
      <ErrorNote message={error} />

      <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-3">
        {onBack && (
          <Button type="button" variant="ghost" size="lg" disabled={busy} onClick={onBack}>
            {t("orientation.back")}
          </Button>
        )}
        {onSkip && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={busy}
            onClick={onSkip}
            className="ml-auto"
          >
            {t("intake.skip")}
          </Button>
        )}
        <Button
          type="submit"
          size="lg"
          disabled={!ready}
          loading={busy}
          className={clsx("w-full sm:w-auto", !onSkip && "sm:ml-auto")}
        >
          {t("orientation.continue")}
        </Button>
      </div>
    </form>
  );
}

function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-5 rounded-(--radius-control) bg-danger-soft px-3 py-2 text-sm text-danger"
    >
      {message}
    </p>
  );
}

/** Three ways to start. Taking one is the last tap of sign-up. */
function Options({
  options,
  busy,
  onPick,
}: {
  options: IntakeOption[];
  busy: boolean;
  onPick: (id: string) => void;
}) {
  const { t } = useTranslation();

  // Reasons arrive as codes, so they are read in the interface language.
  const say = ({ code, ...details }: IntakeReason): string => {
    if (code === "taught_in") return t(`intake.taughtIn.${details.language}`);
    if (code === "purpose") return t(`intake.forPurpose.${details.purpose}`);
    const tasks = details.tasks?.map((task) => `«${t(`intake.opt.task_preferences.${task}`)}»`);
    return t(`intake.reason.${code}`, { ...details, tasks: tasks?.join(", ") });
  };

  return (
    <ul className="mt-6 flex flex-col gap-3">
      {options.map((option) => (
        <li key={option.id}>
          <button
            type="button"
            disabled={busy}
            onClick={() => onPick(option.id)}
            className="flex w-full items-center gap-4 rounded-(--radius-tile) border-2 border-ink-200 bg-surface/60 p-4 text-left transition-[border-color,transform] duration-150 ease-out active:scale-[0.99] disabled:cursor-wait disabled:opacity-60 fine:hover:border-brand-edge"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-brand-700">
                {t(`intake.kind.${option.kind}`)}
              </span>
              <span className="mt-0.5 block text-lg leading-snug font-semibold text-ink-900">
                {option.title}
              </span>
              <span className="mt-1 block text-sm text-pretty text-ink-600">
                {option.reasons.map(say).join(" · ")}
              </span>
            </span>
            <svg
              aria-hidden
              viewBox="0 0 20 20"
              className="h-5 w-5 shrink-0 text-brand-700"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M7 4l6 6-6 6" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  );
}
