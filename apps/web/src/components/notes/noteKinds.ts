/**
 * The kinds of Community Note. Notes can be about any topic, not only health.
 * The stored values keep their original names (changing database enum values
 * would delete data), but members only ever see these labels.
 */
export const NOTE_KINDS = [
  {
    value: 'MISSING_CONTEXT',
    label: 'Missing context',
    hint: 'True, but leaves out something important',
  },
  {
    value: 'MISLEADING_MEDICAL_CLAIM',
    label: 'Misleading or not true',
    hint: 'Could mislead people, on any topic',
  },
  {
    value: 'HELPFUL_CLARIFICATION',
    label: 'Helpful extra info',
    hint: 'Adds a useful fact, tip or update',
  },
] as const;

export type NoteKind = (typeof NOTE_KINDS)[number]['value'];

export const NOTE_KIND_LABEL: Record<string, string> = Object.fromEntries(
  NOTE_KINDS.map((k) => [k.value, k.label]),
);
