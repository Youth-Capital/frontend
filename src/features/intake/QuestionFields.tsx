import clsx from "clsx";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Input, Select } from "@/shared/ui";
import type { IntakeAnswer, IntakeField, IntakeQuestion } from "@/shared/types/api";

import { LANGUAGE_ROWS, visibleFields, withField } from "./answers";

const TASHKENT = "TAS";
const LEVELS = ["none", "basic", "conversational", "fluent"];

interface Props {
  question: IntakeQuestion;
  answer: IntakeAnswer;
  disabled: boolean;
  /** The heading that names the question; its first field has no other label. */
  headingId: string;
  /** `tapped` is false for the arrow keys, which pass through options. */
  onChange: (answer: IntakeAnswer, tapped: boolean) => void;
}

/** The controls of one intake question. Shared by sign-up and the jobs page. */
export function QuestionFields({ question, answer, disabled, headingId, onChange }: Props) {
  const { t } = useTranslation();
  const tapped = useRef(false);
  const fields = visibleFields(question, answer);
  const searching = fields[0].kind === "PROFESSION";
  const canSearch = question.fields.some((field) => field.kind === "PROFESSION");

  return (
    <div
      className="flex flex-col gap-6"
      onPointerDown={() => {
        tapped.current = true;
      }}
      onKeyDown={() => {
        tapped.current = false;
      }}
    >
      {canSearch && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            const { target_role: _role, ...rest } = answer;
            onChange(searching ? rest : { ...rest, target_role: "" }, false);
          }}
          className="-my-2 min-h-11 self-start text-left text-sm font-semibold text-brand-700 underline underline-offset-4 hover:no-underline"
        >
          {t(searching ? "intake.pickTasks" : "intake.knowRole")}
        </button>
      )}

      {fields.map((field, index) => (
        <FieldControl
          key={field.id}
          field={field}
          labelledBy={index === 0 ? headingId : undefined}
          value={answer[field.id]}
          disabled={disabled}
          onChange={(value) =>
            onChange(withField(question, answer, field.id, value), tapped.current)
          }
        />
      ))}
    </div>
  );
}

interface FieldControlProps {
  field: IntakeField;
  /** Set on the question's first field, which is drawn larger. */
  labelledBy?: string;
  value: IntakeAnswer[string] | undefined;
  disabled: boolean;
  onChange: (value: IntakeAnswer[string]) => void;
}

function FieldControl(props: FieldControlProps) {
  const { t } = useTranslation();
  const name = useId();
  const { field, value, disabled, onChange } = props;

  switch (field.kind) {
    case "TEXT":
      return (
        <Input
          id={name}
          label={t(`intake.field.${field.id}`)}
          value={String(value ?? "")}
          maxLength={80}
          autoFocus
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case "PROFESSION":
      return <ProfessionSearch {...props} />;
    case "LANGUAGES":
      return <LanguageRows {...props} />;
    case "REGION":
      return <RegionChoice {...props} />;
    default:
      return <Choices {...props} />;
  }
}

function Choices({ field, labelledBy, value, disabled, onChange }: FieldControlProps) {
  const { t } = useTranslation();
  const name = useId();
  const main = Boolean(labelledBy);
  const multi = field.kind === "MULTI";
  const picked = Array.isArray(value) ? value : value ? [String(value)] : [];
  const full = multi && field.max_choices > 0 && picked.length >= field.max_choices;

  const toggle = (code: string) => {
    if (!multi) onChange(code);
    else if (picked.includes(code)) onChange(picked.filter((item) => item !== code));
    else onChange([...picked, code]);
  };

  return (
    <fieldset aria-labelledby={labelledBy} className="min-w-0">
      {!main && (
        <legend className="mb-3 text-sm font-semibold text-ink-800">
          {t(`intake.field.${field.id}`)}
        </legend>
      )}
      <div
        className={clsx(
          "grid",
          main ? "gap-3 sm:grid-cols-2" : "grid-cols-2 gap-2 sm:grid-cols-4",
        )}
      >
        {field.choices.map((choice) => {
          const on = picked.includes(choice.value);
          return (
            <Choice
              key={choice.value}
              name={name}
              multi={multi}
              compact={!main}
              label={t(`intake.opt.${field.id}.${choice.value}`)}
              on={on}
              disabled={disabled || (full && !on)}
              onChange={() => toggle(choice.value)}
            />
          );
        })}
      </div>
      {multi && field.max_choices > 0 && (
        <p aria-live="polite" className="mt-3 text-sm text-ink-600">
          {t("intake.picked", { picked: picked.length, max: field.max_choices })}
        </p>
      )}
    </fieldset>
  );
}

/** One option: a native radio or checkbox drawn as a tile. */
function Choice({
  name,
  label,
  on,
  multi = false,
  compact = false,
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  on: boolean;
  multi?: boolean;
  compact?: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  return (
    <label
      className={clsx(
        "relative flex items-center rounded-(--radius-tile) border-2 select-none",
        "transition-[background-color,border-color,transform] duration-150 ease-out",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700",
        compact
          ? "min-h-11 justify-center px-2 py-2 text-center text-sm"
          : "min-h-14 gap-3 px-4 py-3 text-[0.9375rem]",
        disabled ? "cursor-not-allowed" : "cursor-pointer active:scale-[0.99]",
        on
          ? "border-brand-edge bg-brand-fill text-on-brand"
          : disabled
            ? "border-ink-200 bg-surface/60 text-ink-500"
            : "border-ink-200 bg-surface/60 text-ink-800 fine:hover:border-brand-edge",
      )}
    >
      <input
        type={multi ? "checkbox" : "radio"}
        name={name}
        checked={on}
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
      />
      <span className="min-w-0 flex-1 leading-snug font-medium text-pretty">{label}</span>
      {!compact && (
        <span
          aria-hidden
          className={clsx(
            "flex h-6 w-6 shrink-0 items-center justify-center border-2 transition-colors duration-150",
            multi ? "rounded-md" : "rounded-full",
            on ? "border-on-brand bg-on-brand text-brand-fill" : "border-ink-400 bg-transparent",
          )}
        >
          {on && (
            <svg
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          )}
        </span>
      )}
    </label>
  );
}

/** Tashkent in one tap, the other regions from a list. */
function RegionChoice({ field, labelledBy, value, disabled, onChange }: FieldControlProps) {
  const { t } = useTranslation();
  const name = useId();
  const tashkent = field.choices.find((choice) => choice.value === TASHKENT);

  return (
    <fieldset aria-labelledby={labelledBy} className="grid min-w-0 items-center gap-3 sm:grid-cols-2">
      {tashkent && (
        <Choice
          name={name}
          label={tashkent.label ?? tashkent.value}
          on={value === TASHKENT}
          disabled={disabled}
          onChange={() => onChange(TASHKENT)}
        />
      )}
      <Select
        id={`${name}-other`}
        aria-label={t("intake.otherRegion")}
        className="min-h-14"
        value={value && value !== TASHKENT ? String(value) : ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          {t("intake.otherRegion")}
        </option>
        {field.choices
          .filter((choice) => choice.value !== TASHKENT)
          .map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
      </Select>
    </fieldset>
  );
}

function ProfessionSearch({ field, value, disabled, onChange }: FieldControlProps) {
  const { t, i18n } = useTranslation();
  const name = useId();
  const [query, setQuery] = useState("");

  const wanted = query.trim().toLocaleLowerCase(i18n.language);
  const found = field.choices.filter((choice) =>
    (choice.label ?? "").toLocaleLowerCase(i18n.language).includes(wanted),
  );

  return (
    <div className="flex flex-col gap-4">
      <Input
        id={name}
        label={t("intake.field.target_role")}
        placeholder={t("intake.rolePlaceholder")}
        value={query}
        autoFocus
        autoComplete="off"
        disabled={disabled}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          // Enter takes the only one left. Once it is taken, Enter continues.
          if (event.key === "Enter" && found.length === 1 && value !== found[0].value) {
            event.preventDefault();
            onChange(found[0].value);
          }
        }}
      />
      {found.length === 0 ? (
        <p role="status" className="text-sm text-ink-600">
          {t("intake.roleNotFound")}
        </p>
      ) : (
        <fieldset
          aria-label={t("intake.field.target_role")}
          className="grid min-w-0 gap-3 sm:grid-cols-2"
        >
          {found.map((choice) => (
            <Choice
              key={choice.value}
              name={`${name}-role`}
              label={choice.label ?? choice.value}
              on={value === choice.value}
              disabled={disabled}
              onChange={() => onChange(choice.value)}
            />
          ))}
        </fieldset>
      )}
    </div>
  );
}

function LanguageRows({ field, value, disabled, onChange }: FieldControlProps) {
  const { t } = useTranslation();
  const name = useId();
  const levels = (value ?? {}) as Record<string, string>;
  const rows = [...new Set([...LANGUAGE_ROWS, ...Object.keys(levels)])];
  const others = field.choices.filter((choice) => !rows.includes(choice.value));

  return (
    <div className="flex flex-col gap-5">
      {rows.map((code) => (
        <fieldset key={code} className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-ink-800">
            {t(`spokenLanguages.name.${code}`)}
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LEVELS.map((level) => (
              <Choice
                key={level}
                name={`${name}-${code}`}
                compact
                label={t(`intake.opt.target_language_level.${level}`)}
                on={levels[code] === level}
                disabled={disabled}
                onChange={() => onChange({ ...levels, [code]: level })}
              />
            ))}
          </div>
        </fieldset>
      ))}

      {others.length > 0 && (
        <Select
          id={`${name}-add`}
          aria-label={t("intake.addLanguage")}
          value=""
          disabled={disabled}
          onChange={(event) => onChange({ ...levels, [event.target.value]: "" })}
        >
          <option value="" disabled>
            {t("intake.addLanguage")}
          </option>
          {others.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {t(`spokenLanguages.name.${choice.value}`)}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
