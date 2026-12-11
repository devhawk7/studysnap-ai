import { z } from "zod";
import {
  study,
  pref,
  segment,
  type Study,
  type Pref,
  type Segment,
} from "./schema";
export const sessionSchema = z.object({
  id: z.string(),
  data: study,
  source: z.string(),
  segments: z.array(segment),
  prefs: pref,
  demo: z.boolean(),
  marks: z.record(z.string(), z.enum(["known", "review"])),
  order: z.array(z.string()),
  position: z.number(),
  onlyReview: z.boolean(),
  answers: z.record(z.string(), z.number()),
  ids: z.array(z.string()),
  idx: z.number(),
  mode: z.enum(["Practice", "Exam"]),
  began: z.number(),
  ended: z.number(),
  deadline: z.number(),
  tab: z.string(),
});
export type Session = z.infer<typeof sessionSchema>;
export function createSession(
  data: Study,
  source: string,
  segments: Segment[],
  prefs: Pref,
  demo = false,
): Session {
  return {
    id: crypto.randomUUID(),
    data,
    source,
    segments,
    prefs,
    demo,
    marks: {},
    order: data.flashcards.map((x) => x.id),
    position: 0,
    onlyReview: false,
    answers: {},
    ids: data.quiz.map((x) => x.id),
    idx: 0,
    mode: "Practice",
    began: 0,
    ended: 0,
    deadline: 0,
    tab: "Overview",
  };
}
export function resetQuiz(
  s: Session,
  ids = s.data.quiz.map((q) => q.id),
): Session {
  return {
    ...s,
    ids,
    answers: {},
    idx: 0,
    began: 0,
    ended: 0,
    deadline: 0,
    tab: "Quiz",
  };
}
