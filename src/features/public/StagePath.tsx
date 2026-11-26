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
            {index > 0 && <Rail strength={RAIL_STRENGTH[index - 1]} />}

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
 * How bright each of the four stretches is, left to right.
 *
 * The one rule this replaces was a gradient: lavender where it began, white
 * through the middle, lavender again at the end. That shape is worth keeping —
 * it is what made the row read as one lit path rather than four dashes — so
 * each stretch carries the brightness the gradient had at its own position.
 */
const RAIL_STRENGTH = [10, 60, 60, 10];

/**
 * The lit stretch between a node and the one before it.
 *
 * There was a single rule across the whole row, and it ran visibly through
 * all five icons. That is not a z-index slip to patch: an absolutely
 * positioned element paints after its parent's in-flow content whatever the
 * source order says, so the discs were never going to cover it — and making
 * them cover it would only have hidden the crossing behind five opaque
 * circles, leaving the line butted hard against each one.
 *
 * Four separate stretches have nothing to cross. Each stops `--rail-clear`
 * short of a node's centre — 6px outside a disc, 4px outside a hovered one —
 * and fades out before it gets there, so the line approaches the icon as
 * light rather than as a joint.
 *
 * The geometry is read off the row: the columns are `flex-1` from a zero
 * basis, so each is exactly as wide as the next, and the previous node's
 * centre is half a column plus one gap to the left of this one's edge.
 */
function Rail({ strength }: { strength: number }) {
  const ink = `color-mix(in oklab, var(--band-ink) ${strength}%, var(--band-muted))`;
  return (
    <span
      aria-hidden
      /* 16px tall around a 1px line: the room the glow needs. Centred on the
         disc's centre, which is 24px down from the top of the row. */
      className="pointer-events-none absolute top-4 h-4"
      style={{
        left: "calc(-50% - var(--rail-gap) + var(--rail-clear))",
        right: "calc(50% + var(--rail-clear))",
        backgroundImage: [
          `linear-gradient(90deg, transparent 0%, ${ink} 26%, ${ink} 74%, transparent 100%)`,
          // The halo, as a background rather than a box-shadow: a shadow is
          // cast by the box and would end squarely at both tips, while this
          // one follows the line's own fade out. Its vertical radius is half
          // the element, so it reaches nothing exactly at the edge.
          `radial-gradient(58% 50% at 50% 50%, color-mix(in oklab, ${ink} 34%, transparent) 0%, transparent 70%)`,
        ].join(", "),
        backgroundSize: "100% 1px, 100% 100%",
        backgroundPosition: "center center, center center",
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
