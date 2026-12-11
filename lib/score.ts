import type { Study } from "./schema";
export function score(quiz: Study["quiz"], answers: Record<string, number>) {
  let correct = 0,
    unanswered = 0;
  const topics: Record<string, { correct: number; total: number }> =
    Object.create(null);
  for (const q of quiz) {
    const t = (topics[q.topic] ??= { correct: 0, total: 0 });
    t.total++;
    if (answers[q.id] === undefined) unanswered++;
    else if (answers[q.id] === q.correctAnswerIndex) {
      correct++;
      t.correct++;
    }
  }
  return {
    correct,
    unanswered,
    incorrect: quiz.length - correct - unanswered,
    percent: Math.round((100 * correct) / (quiz.length || 1)),
    topics: Object.entries(topics).sort(
      (a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total,
    ),
  };
}
