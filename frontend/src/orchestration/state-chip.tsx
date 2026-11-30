// A status dot (or spinner) with a label and an optional note, in the tone of the state.
import type { Chip, Tone } from "./orch-logic";

export const TONE_COLOR: Record<Tone, string> = {
  done: "var(--done)", working: "var(--working)", needs: "var(--blocked)", pending: "var(--dim)", blocked: "#b48ef0", failed: "var(--error)",
};

export function Dot({ tone }: { tone: Tone }) {
  if (tone === "working") return <span className="spin" aria-hidden="true" />;
  const hollow = tone === "pending";
  return <span className="or-dot" aria-hidden="true" style={{ background: hollow ? "transparent" : TONE_COLOR[tone], border: hollow ? `1.5px solid ${TONE_COLOR[tone]}` : undefined }} />;
}

export function StateChip({ chip }: { chip: Chip }) {
  return (
    <span className="or-chip" style={{ color: TONE_COLOR[chip.tone] }}>
      <Dot tone={chip.tone} />{chip.label}
      {chip.note ? <span className="or-note">{chip.note}</span> : null}
    </span>
  );
}
