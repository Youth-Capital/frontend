import { useTranslation } from "react-i18next";

/**
 * The five stages, lit on one line.
 *
 * This is the third attempt at this row, and the first two failed the same
 * way: floated over the artwork, the labels measured 1.9:1 against the lit
 * part of the picture and the white icons 1.0 — white on white. Positioning
 * them into a dark patch only works at the width you happened to check,
 * because the picture crops differently at every size.
 *
 * So the row brings its own darkness with it. A soft band sits behind the
 * whole strip and fades out top and bottom, leaving no edge, and each node is
 * a filled disc rather than an outline. The contrast is then a property of
 * the markup: whatever the road is doing underneath, the ground beneath the
 * type is known.
 */

const STAGES = [
  { key: "discover", icon: <CompassIcon /> },
  { key: "learn", icon: <BookIcon /> },
  { key: "build", icon: <ToolsIcon /> },
  { key: "experience", icon: <SparkIcon /> },
  { key: "opportunities", icon: <DoorIcon /> },
];

export function StagePath() {
  const { t } = useTranslation();

  return (
    <div className="relative w-full max-w-2xl py-6">
      {/* The band that makes the ground knowable. Fades at both ends so it
          reads as light falling on the road, not as a panel laid over it. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[-9rem] inset-y-[-3rem] -z-10"
        style={{
          // The gradient has to reach nothing well inside its own box. The
          // first attempt still carried opacity at the edges, and the element
          // bounds cut it off — drawing exactly the rectangle this technique
          // exists to avoid.
          background:
            "radial-gradient(70% 68% at 50% 50%, color-mix(in oklab, var(--band) 96%, transparent) 0%, color-mix(in oklab, var(--band) 88%, transparent) 46%, color-mix(in oklab, var(--band) 40%, transparent) 70%, transparent 88%)",
        }}
      />

      {/*
        The row owns both numbers the stretches between the nodes are drawn
        from: the gap between columns, and how far short of a node's centre a
        stretch has to stop. Declared here and read back there, so changing the
        spacing cannot leave the line reaching into an icon.
      */}
      <ol
        className="relative flex items-start justify-between"
        style={{
          gap: "var(--rail-gap)",
          ["--rail-gap" as string]: "0.25rem",
          ["--rail-clear" as string]: "1.9rem",
        }}
      >
        {STAGES.map((stage, index) => (
          <li
            key={stage.key}
            className="group relative flex min-w-0 flex-1 cursor-default flex-col items-center gap-2.5 text-center"
          >
            {index > 0 && <Rail />}

            <span
              className="flex h-12 w-12 items-center justify-center rounded-full transition-[transform,box-shadow] duration-300 group-hover:scale-110"
              style={{
                // Opaque, not translucent: the disc is the icon's ground.
                background: "var(--band)",
                border: "1px solid color-mix(in oklab, var(--band-muted) 60%, transparent)",
                color: "var(--band-ink)",
                boxShadow:
                  "0 0 20px color-mix(in oklab, var(--band-muted) 45%, transparent), inset 0 0 12px color-mix(in oklab, var(--band-dim) 25%, transparent)",
              }}
            >
              {stage.icon}
            </span>

            <span className="text-[11px] font-semibold uppercase tracking-[0.09em] leading-tight">
              {t(`landing.stage.${stage.key}.title`)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The hint of a line between a node and the one before it.
 *
 * Two things were wrong with the rule this replaces, and only one of them was
 * the crossing. A single absolutely positioned line spanned the row, and such
 * an element paints after its parent's in-flow content whatever the source
 * order says — so the opaque discs were never going to cover it. Drawn per
 * gap it has nothing to cross. But it was also the brightest thing in the
 * strip: white at the centre with a 14px glow, louder than the icons it was
 * there to connect.
 *
 * So it is now a hairline and no more: `--band-rail`, the muted lavender
 * thinned until it measures 1.70:1 against the band — solved per theme in
 * deep.css, since both the lavender and the ground move between the two —
 * fading to nothing well before either disc, no glow. The icons are
 * the content and the line is grammar — it only has to say that these five
 * are one sequence, and at this weight you read the sequence without ever
 * looking at the line.
 *
 * The geometry is read off the row: the columns are `flex-1` from a zero
 * basis, so each is exactly as wide as the next, and the previous node's
 * centre is half a column plus one gap to the left of this one's edge. The
 * stretch stops `--rail-clear` short of it — 6px outside a disc, 4px outside
 * a hovered one.
 */
function Rail() {
  return (
    <span
      aria-hidden
      /* A 1px line centred in a 16px box, because the box can be centred on
         the disc's centre exactly — 24px down from the top of the row — and
         an odd-pixel line cannot. */
      className="pointer-events-none absolute top-4 h-4"
      style={{
        left: "calc(-50% - var(--rail-gap) + var(--rail-clear))",
        right: "calc(50% + var(--rail-clear))",
        backgroundImage:
          "linear-gradient(90deg, transparent 0%, var(--band-rail) 32%, var(--band-rail) 68%, transparent 100%)",
        backgroundSize: "100% 1px",
        backgroundPosition: "center center",
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

/* ------------------------------------------------------------------ glyphs */

const stroke = {
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
};

/** Discover: finding a direction. */
function CompassIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="9" {...stroke} />
      <path d="M15.5 8.5l-2 5-5 2 2-5 5-2Z" {...stroke} />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H19v14H5.5A1.5 1.5 0 0 0 4 19.5v-14Z" {...stroke} />
      <path d="M8 8h7M8 11.5h5" {...stroke} />
    </svg>
  );
}

/** Build skills: something made, not something read. */
function ToolsIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M14.5 5.5a3.5 3.5 0 0 0 4.6 4.6L21 12l-9 9-3-3 9-9-1.9-1.9a3.5 3.5 0 0 0-1.6-1.6Z"
        {...stroke}
      />
      <path d="M6 18l-2 2" {...stroke} />
    </svg>
  );
}

/** Experience: proof that something happened. */
function SparkIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 3l2 6.2 6.2 2-6.2 2-2 6.2-2-6.2L3.8 11.2l6.2-2L12 3Z" {...stroke} />
    </svg>
  );
}

/** Opportunity: an opening. */
function DoorIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden>
      <path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" {...stroke} />
      <path d="M4 21h16" {...stroke} />
      <circle cx="14.5" cy="12.5" r="1" fill="currentColor" />
    </svg>
  );
}
