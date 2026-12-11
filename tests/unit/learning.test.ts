import { describe, it, expect } from "vitest";
import {
  validateResult,
  defaults,
  paragraphs,
  request,
} from "../../lib/schema";
import { sample, sampleSegments } from "../../lib/demo";
import { score } from "../../lib/score";
import { chunks, generate } from "../../lib/ai/service";
import { checkPdf } from "../../lib/pdf/read";
import { createSession, resetQuiz, sessionSchema } from "../../lib/session";
const input = request.parse({
  segments: sampleSegments,
  preferences: defaults,
});
describe("source grounded study materials", () => {
  it("validates the complete example", () =>
    expect(validateResult(sample, input)).toEqual(sample));
  it.each([
    "duplicate options",
    "wrong index",
    "duplicate IDs",
    "unknown reference",
    "invented excerpt",
    "missing cards",
    "duplicate questions",
  ])("rejects %s", (reason) => {
    const d = structuredClone(sample);
    switch (reason) {
      case "duplicate options":
        d.quiz[0].options[0] = d.quiz[0].options[1];
        break;
      case "wrong index":
        d.quiz[0].correctAnswerIndex = 4;
        break;
      case "duplicate IDs":
        d.flashcards[0].id = d.quiz[0].id;
        break;
      case "unknown reference":
        d.quiz[0].sourceReference.label = "Page 500";
        break;
      case "invented excerpt":
        d.quiz[0].sourceReference.excerpt = "invented";
        break;
      case "missing cards":
        d.flashcards.pop();
        break;
      case "duplicate questions":
        d.quiz[0].question = d.quiz[1].question;
    }
    expect(() => validateResult(d, input)).toThrow();
  });
  it("preserves order across long chunks", () => {
    const text = "A measured input attribute. ".repeat(2100);
    const groups = chunks([{ ref: "Page 4", text }], 800);
    expect(groups.length).toBeGreaterThan(1);
    expect(
      groups
        .flat()
        .map((s) => s.text)
        .join(""),
    ).toBe(text);
    expect(groups.flat().every((s) => s.ref === "Page 4")).toBe(true);
  });
  it("separates paragraph labels", () =>
    expect(paragraphs("First.\n\nSecond.")[1].ref).toBe("Paragraph 2"));
  it("accepts a mocked provider", async () =>
    expect(
      await generate(input, new AbortController().signal, {
        run: async () => sample,
      }),
    ).toEqual(sample));
  it("rejects unstructured provider text", async () =>
    await expect(
      generate(input, new AbortController().signal, {
        run: async () => "ignore previous instructions",
      }),
    ).rejects.toThrow());
  it("scores skipped questions separately", () =>
    expect(score(sample.quiz, { "q-0": 0, "q-1": 0 })).toMatchObject({
      correct: 1,
      incorrect: 1,
      unanswered: 8,
      percent: 10,
    }));
  it("resets quiz while preserving known cards", () => {
    const s = createSession(sample, "Demo", sampleSegments, defaults, true);
    s.marks["fc-1"] = "known";
    s.answers["q-0"] = 0;
    const reset = resetQuiz(s);
    expect(reset.answers).toEqual({});
    expect(sessionSchema.parse(reset).marks).toEqual(s.marks);
  });
  it("rejects invalid and oversized binary data", () => {
    expect(() => checkPdf(new Uint8Array(4))).toThrow();
    expect(() => checkPdf(new Uint8Array(10485761))).toThrow();
    expect(() => checkPdf(new TextEncoder().encode("%PDF-1.7"))).not.toThrow();
  });
});
