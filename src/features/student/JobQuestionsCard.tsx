import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { isReady } from "@/features/intake/answers";
import { QuestionFields } from "@/features/intake/QuestionFields";
import { api } from "@/shared/api/client";
import { useApiError } from "@/shared/hooks/useApiError";
import { Button, Card } from "@/shared/ui";
import type { IntakeAnswer, JobQuestions } from "@/shared/types/api";

const KEY = ["job-questions"];
const LATER = "yk_job_questions_later";
const HEADING = "job-question-heading";

/**
 * Languages and place of work, for somebody whose sign-up did not need them.
 *
 * "Not now" holds until the browser session ends: the answers help, they are
 * not a condition for reading vacancies.
 */
export function JobQuestionsCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const describeError = useApiError();
  const [later, setLater] = useState(() => sessionStorage.getItem(LATER) === "1");
  const [drafts, setDrafts] = useState<Record<string, IntakeAnswer>>({});

  const pending = useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get<JobQuestions>("/ai/intake/jobs/")).data,
    enabled: !later,
  });

  const save = useMutation({
    mutationFn: async (body: { question: string; value: IntakeAnswer }) =>
      (await api.post<JobQuestions>("/ai/intake/jobs/", body)).data,
    onSuccess: (data) => {
      queryClient.setQueryData(KEY, data);
      void queryClient.invalidateQueries({ queryKey: ["vacancies"] });
      void queryClient.invalidateQueries({ queryKey: ["external-vacancies"] });
      void queryClient.invalidateQueries({ queryKey: ["student", "dashboard"] });
    },
  });

  const question = pending.data?.questions[0];
  if (later || !question) return null;

  const answer = drafts[question.id] ?? pending.data?.answers[question.id] ?? {};
  const ready = isReady(question, answer);

  return (
    <Card>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !save.isPending) save.mutate({ question: question.id, value: answer });
        }}
      >
        <h2 id={HEADING} className="text-base font-semibold text-ink-900">
          {t(`intake.q.${question.id}`)}
        </h2>
        <p className="mt-0.5 mb-5 text-sm text-ink-600">{t("intake.jobsHint")}</p>
        <QuestionFields
          key={question.id}
          question={question}
          answer={answer}
          disabled={save.isPending}
          headingId={HEADING}
          onChange={(next) => setDrafts((before) => ({ ...before, [question.id]: next }))}
        />
        {save.isError && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {describeError(save.error)}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="submit" disabled={!ready} loading={save.isPending}>
            {t("common.save")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              sessionStorage.setItem(LATER, "1");
              setLater(true);
            }}
          >
            {t("intake.notNow")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
