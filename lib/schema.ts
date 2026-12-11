import { z } from "zod";
export const pref = z.object({
  difficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]),
  length: z.enum(["Short", "Standard", "Detailed"]),
  cards: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]),
  questions: z.union([
    z.literal(5),
    z.literal(10),
    z.literal(15),
    z.literal(20),
  ]),
  language: z.enum(["Auto-detect", "English", "Uzbek", "Russian"]),
});
export const defaults: z.infer<typeof pref> = {
  difficulty: "Medium",
  length: "Standard",
  cards: 10,
  questions: 10,
  language: "Auto-detect",
};
export const segment = z.object({
  ref: z.string().regex(/^(Page|Paragraph) [1-9]\d*$/),
  text: z.string().trim().min(1).max(160000),
});
export const request = z.object({
  segments: z.array(segment).min(1).max(2000),
  preferences: pref,
  section: z.enum(["all", "quiz", "flashcards", "summary"]).default("all"),
});
const ref = z.object({ label: z.string(), excerpt: z.string().nullable() });
const difficulty = z.enum(["Easy", "Medium", "Hard"]);
const base = { id: z.string(), sourceReference: ref };
export const concept = z.object({
  ...base,
  term: z.string(),
  definition: z.string(),
  example: z.string().nullable(),
});
export const card = z.object({
  ...base,
  question: z.string(),
  answer: z.string(),
  explanation: z.string(),
  difficulty,
});
export const question = z.object({
  ...base,
  question: z.string(),
  options: z.array(z.string()),
  correctAnswerIndex: z.number().int(),
  explanation: z.string(),
  difficulty,
  topic: z.string(),
});
export const summaryFields = {
  title: z.string(),
  subject: z.string(),
  language: z.string(),
  overview: z.string(),
  keyTakeaways: z.array(z.string()),
  concepts: z.array(concept),
  formulas: z.array(z.string()),
  examples: z.array(z.string()),
  misconceptions: z.array(z.string()),
  examChecklist: z.array(z.string()),
  sourceReferences: z.array(ref),
};
export const metadata = {
  status: z.enum(["ok", "insufficient_content"]),
  warnings: z.array(z.string()),
};
export const study = z.object({
  ...metadata,
  ...summaryFields,
  flashcards: z.array(card),
  quiz: z.array(question),
});
export type Study = z.infer<typeof study>;
export type Input = z.infer<typeof request>;
export type Pref = z.infer<typeof pref>;
export type Segment = z.infer<typeof segment>;
export const sectionSchemas = {
  all: study,
  summary: z.object({ ...metadata, ...summaryFields }),
  quiz: z.object({ ...metadata, quiz: z.array(question) }),
  flashcards: z.object({ ...metadata, flashcards: z.array(card) }),
};
export function paragraphs(text: string): Segment[] {
  return text
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((text, i) => ({ ref: "Paragraph " + (i + 1), text: text.trim() }));
}
export function validateResult(raw: unknown, input: Input) {
  const result = sectionSchemas[input.section].parse(raw);
  if (result.status === "insufficient_content")
    throw new Error(
      "Insufficient educational content. Add more lecture material.",
    );
  const data = result as Partial<Study>;
  const norm = (s: string) =>
    s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  const unique = (v: string[]) =>
    new Set(v.map(norm)).size === v.length && v.every((x) => x.trim());
  if (
    data.overview !== undefined &&
    (!data.title?.trim() ||
      !data.subject?.trim() ||
      !data.language?.trim() ||
      !data.overview.trim() ||
      !data.keyTakeaways?.length ||
      !data.sourceReferences?.length)
  )
    throw Error("Empty summary");
  if (
    data.flashcards?.some((c) => !c.answer.trim() || !c.explanation.trim()) ||
    data.quiz?.some((q) => !q.explanation.trim() || !q.topic.trim()) ||
    data.concepts?.some((c) => !c.term.trim() || !c.definition.trim())
  )
    throw Error("Empty educational content");
  const refs = new Map(input.segments.map((s) => [s.ref, s.text]));
  const items = [
    ...(data.concepts || []),
    ...(data.flashcards || []),
    ...(data.quiz || []),
  ];
  if (!unique(items.map((x) => x.id))) throw Error("Duplicate study IDs");
  for (const r of [
    ...items.map((x) => x.sourceReference),
    ...(data.sourceReferences || []),
  ]) {
    const t = refs.get(r.label);
    if (!t || (r.excerpt && !norm(t).includes(norm(r.excerpt))))
      throw Error("Invalid source reference");
  }
  for (const [list, n] of [
    [data.flashcards, input.preferences.cards],
    [data.quiz, input.preferences.questions],
  ] as const) {
    if (list && (list.length !== n || !unique(list.map((x) => x.question))))
      throw Error("Invalid study item count or duplicate questions");
  }
  for (const q of data.quiz || [])
    if (
      q.options.length !== 4 ||
      !unique(q.options) ||
      q.correctAnswerIndex < 0 ||
      q.correctAnswerIndex > 3
    )
      throw Error("Invalid answer options");
  return result;
}
