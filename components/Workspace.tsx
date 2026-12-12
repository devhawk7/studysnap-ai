import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Shuffle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Check,
  Download,
  Copy,
} from "lucide-react";
import { Button } from "./ui/button";
import { resetQuiz, type Session } from "@/lib/session";
import { score } from "@/lib/score";
import MathText from "./MathText";
function download(name: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Workspace({
  s,
  update,
  regenerate,
  notify,
}: {
  s: Session;
  update: (s: Session) => void;
  regenerate: (v: "summary" | "quiz" | "flashcards") => void;
  notify: (s: string) => void;
}) {
  const d = s.data;
  const set = (p: Partial<Session>) => update({ ...s, ...p });
  const [back, flip] = useState(false),
    [minutes, setMinutes] = useState(0),
    [now, clock] = useState(0);
  const reduced = useReducedMotion();
  const deck = s.order
    .map((id) => d.flashcards.find((c) => c.id === id)!)
    .filter((c) => c && (!s.onlyReview || s.marks[c.id] === "review"));
  const pos = Math.min(s.position, Math.max(0, deck.length - 1));
  const card = deck[pos];
  const quiz = s.ids
      .map((id) => d.quiz.find((q) => q.id === id)!)
      .filter(Boolean),
    q = quiz[s.idx];
  const stats = score(quiz, s.answers);
  const missed = quiz.filter((x) => s.answers[x.id] !== x.correctAnswerIndex);
  const known = Object.values(s.marks).filter((x) => x === "known").length;
  function move(i: number) {
    flip(false);
    set({ position: Math.min(Math.max(0, i), deck.length - 1) });
  }
  useEffect(() => {
    if (s.tab !== "Flashcards") return;
    function key(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement).closest("button,input,select,textarea,a") ||
        e.repeat
      )
        return;
      if (e.key === " ") {
        e.preventDefault();
        flip((b) => !b);
      }
      if (e.key === "ArrowRight") move(pos + 1);
      if (e.key === "ArrowLeft") move(pos - 1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (!s.began || s.ended || !s.deadline) return;
    const tick = () => {
      clock(Date.now());
      if (Date.now() >= s.deadline)
        set({ ended: s.deadline, tab: "Performance" });
    };
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  });
  function mark(v: "known" | "review") {
    flip(false);
    set({
      marks: { ...s.marks, [card.id]: v },
      position:
        s.onlyReview && v === "known"
          ? pos
          : Math.min(pos + 1, deck.length - 1),
    });
  }
  const summary = [
    d.title,
    d.overview,
    ...d.keyTakeaways,
    ...d.concepts.map(
      (c) =>
        c.term +
        " — " +
        c.definition +
        " (" +
        c.sourceReference.label +
        ")" +
        (c.example ? " " + c.example : ""),
    ),
    ...d.formulas,
    ...d.examples,
    ...d.misconceptions,
    ...d.examChecklist,
    ...d.sourceReferences.map((r) => r.label + " " + (r.excerpt || "")),
    ...d.warnings,
  ].join("\n\n");
  const tabs = ["Overview", "Summary", "Flashcards", "Quiz", "Performance"];
  return (
    <section className="work">
      <span className="eyebrow">
        {s.demo ? "SAMPLE LECTURE" : "STUDY WORKSPACE"}
      </span>
      <h1>{d.title}</h1>
      <p>
        {d.subject} · {s.source} · {d.language}
      </p>
      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={s.tab === t}
            onClick={() => set({ tab: t })}
          >
            {t}
          </button>
        ))}
      </div>
      {d.warnings.length > 0 && (
        <details
          className="panel"
          style={{ padding: "12px 18px", marginBlock: 12 }}
        >
          <summary style={{ cursor: "pointer" }}>
            Source notes · Check unclear passages against the original
          </summary>
          {Array.from(new Set(d.warnings)).map((w) => (
            <p key={w}>{w}</p>
          ))}
        </details>
      )}
      {s.tab === "Overview" && (
        <div className="panel">
          <h2>Your study set</h2>
          <p>
            <MathText text={d.overview} />
          </p>
          <div className="row">
            {["Summary", "Flashcards", "Quiz"].map((t, i) => (
              <Button key={t} onClick={() => set({ tab: t })}>
                {
                  [
                    d.concepts.length + " concepts",
                    d.flashcards.length + " cards",
                    d.quiz.length + " questions",
                  ][i]
                }{" "}
                <ArrowRight size={15} />
              </Button>
            ))}
          </div>
          <h3>Study progress</h3>
          <p>
            {known} cards known ·{" "}
            {s.ended
              ? "Quiz submitted"
              : s.began
                ? "Quiz in progress"
                : "Quiz ready"}
          </p>
          <progress value={known} max={d.flashcards.length} />
          <details>
            <summary>Read source material</summary>
            {s.segments.map((seg) => (
              <p key={seg.ref}>
                <b>{seg.ref}</b> {seg.text}
              </p>
            ))}
          </details>
          <Button
            onClick={() =>
              download(
                "studysnap-session.json",
                JSON.stringify(s, null, 2),
                "application/json",
              )
            }
          >
            <Download size={16} /> Export session
          </Button>
        </div>
      )}
      {s.tab === "Summary" && (
        <div className="panel">
          <h2>Lecture summary</h2>
          <p>
            <MathText text={d.overview} />
          </p>
          {[
            ["Key takeaways", d.keyTakeaways],
            ["Formulas", d.formulas],
            ["Examples", d.examples],
            ["Common misconceptions", d.misconceptions],
            ["Exam checklist", d.examChecklist],
          ].map(
            ([t, list]) =>
              (list as string[]).length > 0 && (
                <div key={String(t)}>
                  <h3>{t}</h3>
                  <ul>
                    {(list as string[]).map((x, i) => (
                      <li key={i}>
                        <MathText text={x} />
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
          <h3>Concepts and definitions</h3>
          {d.concepts.map((c) => (
            <details key={c.id}>
              <summary>{c.term}</summary>
              <p>
                <MathText text={c.definition} />
              </p>
              {c.example && (
                <p>
                  <MathText text={c.example} />
                </p>
              )}
              <small>{c.sourceReference.label}</small>
            </details>
          ))}
          <details>
            <summary>Source references</summary>
            {d.sourceReferences.map((r, i) => (
              <p key={i}>
                {r.label} ·{" "}
                {r.excerpt || s.segments.find((x) => x.ref === r.label)?.text}
              </p>
            ))}
          </details>
          <div className="row">
            <Button
              onClick={() =>
                navigator.clipboard
                  .writeText(summary)
                  .then(() => notify("Summary copied."))
                  .catch(() =>
                    notify(
                      "Clipboard unavailable. Export the summary instead.",
                    ),
                  )
              }
            >
              <Copy size={15} />
              Copy
            </Button>
            <Button onClick={() => download("study-summary.txt", summary)}>
              Export summary
            </Button>
            {!s.demo && (
              <Button onClick={() => regenerate("summary")}>
                Regenerate summary
              </Button>
            )}
          </div>
        </div>
      )}
      {s.tab === "Flashcards" && (
        <div className="panel">
          <div className="spread">
            <h2>Flashcards</h2>
            <small>
              {known} known ·{" "}
              {Object.values(s.marks).filter((x) => x === "review").length} need
              review
            </small>
          </div>
          <div className="row">
            <Button
              onClick={() => {
                const order = [...s.order];
                for (let i = order.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [order[i], order[j]] = [order[j], order[i]];
                }
                flip(false);
                set({ order, position: 0 });
              }}
            >
              <Shuffle size={15} />
              Shuffle
            </Button>
            <Button
              onClick={() => {
                flip(false);
                set({ onlyReview: !s.onlyReview, position: 0 });
              }}
            >
              {s.onlyReview ? "All cards" : "Needs review only"}
            </Button>
          </div>
          {card ? (
            <>
              <motion.button
                key={card.id + back}
                initial={reduced ? false : { rotateX: 10, opacity: 0.65 }}
                animate={{ rotateX: 0, opacity: 1 }}
                className="studycard"
                onClick={() => flip(!back)}
                aria-label="Flip study card"
              >
                <small>
                  {back ? "ANSWER" : "QUESTION"} · {card.difficulty} · {pos + 1}{" "}
                  / {deck.length}
                </small>
                <strong>
                  <MathText text={back ? card.answer : card.question} />
                </strong>
                {back && (
                  <span>
                    <MathText text={card.explanation} /> ·{" "}
                    {card.sourceReference.label}
                  </span>
                )}
                <small>
                  <RotateCcw size={13} /> Flip card
                </small>
              </motion.button>
              <div className="spread">
                <Button disabled={!pos} onClick={() => move(pos - 1)}>
                  <ArrowLeft size={15} />
                  Previous
                </Button>
                <Button
                  disabled={pos === deck.length - 1}
                  onClick={() => move(pos + 1)}
                >
                  Next <ArrowRight size={15} />
                </Button>
              </div>
              <div className="row">
                <Button variant="primary" onClick={() => mark("known")}>
                  <Check size={15} />
                  Known
                </Button>
                <Button onClick={() => mark("review")}>Needs Review</Button>
              </div>
            </>
          ) : (
            <p>No cards marked for review.</p>
          )}
          <progress
            value={Object.keys(s.marks).length}
            max={d.flashcards.length}
          />
          <small>
            {Object.keys(s.marks).length} of {d.flashcards.length} cards rated ·
            Space to flip, arrow keys to navigate
          </small>
          <div className="row">
            <Button
              onClick={() => {
                flip(false);
                set({
                  marks: {},
                  position: 0,
                  onlyReview: false,
                  order: d.flashcards.map((x) => x.id),
                });
              }}
            >
              Restart cards
            </Button>
            {!s.demo && (
              <Button onClick={() => regenerate("flashcards")}>
                Regenerate cards
              </Button>
            )}
          </div>
        </div>
      )}
      {s.tab === "Quiz" && (
        <div className="panel">
          <h2>{s.mode} quiz</h2>
          {!s.began ? (
            <>
              <label>
                Quiz mode
                <select
                  value={s.mode}
                  onChange={(e) =>
                    set({ mode: e.target.value as Session["mode"] })
                  }
                >
                  <option>Practice</option>
                  <option>Exam</option>
                </select>
              </label>
              <p>
                {s.mode === "Practice"
                  ? "Get feedback after each answer."
                  : "Review answers and explanations after submission."}
              </p>
              {s.mode === "Exam" && (
                <label>
                  Time limit
                  <select
                    value={minutes}
                    onChange={(e) => setMinutes(+e.target.value)}
                  >
                    {[0, 5, 10, 20, 30].map((n) => (
                      <option key={n} value={n}>
                        {n ? n + " minutes" : "Untimed"}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Button
                variant="primary"
                onClick={() =>
                  set({
                    began: Date.now(),
                    deadline:
                      s.mode === "Exam" && minutes
                        ? Date.now() + minutes * 60000
                        : 0,
                  })
                }
              >
                Start quiz
              </Button>
            </>
          ) : s.ended ? (
            <>
              <p>
                Quiz submitted · {stats.correct} / {quiz.length} correct
              </p>
              <Button onClick={() => set({ tab: "Performance" })}>
                View results
              </Button>
            </>
          ) : (
            q && (
              <>
                <small>
                  Question {s.idx + 1} of {quiz.length} · {q.difficulty}
                  {s.deadline
                    ? " · " +
                      Math.ceil(
                        Math.max(0, s.deadline - (now || s.began)) / 1000,
                      ) +
                      "s remaining"
                    : ""}
                </small>
                <h3>
                  <MathText text={q.question} />
                </h3>
                <div className="options">
                  {q.options.map((v, i) => {
                    const feedback =
                      s.mode === "Practice" && s.answers[q.id] !== undefined;
                    return (
                      <button
                        key={i}
                        disabled={feedback}
                        aria-pressed={s.answers[q.id] === i}
                        className={
                          feedback && i === q.correctAnswerIndex
                            ? "correct"
                            : feedback && s.answers[q.id] === i
                              ? "wrong"
                              : ""
                        }
                        onClick={() =>
                          set({ answers: { ...s.answers, [q.id]: i } })
                        }
                      >
                        <b>{"ABCD"[i]}</b>
                        <MathText text={v} />
                      </button>
                    );
                  })}
                </div>
                {s.mode === "Practice" && s.answers[q.id] !== undefined && (
                  <p role="status">
                    <b>
                      {s.answers[q.id] === q.correctAnswerIndex
                        ? "Correct."
                        : "Correct answer: " +
                          q.options[q.correctAnswerIndex] +
                          "."}
                    </b>{" "}
                    <MathText text={q.explanation} /> ·{" "}
                    {q.sourceReference.label}
                  </p>
                )}
                <div className="row">
                  {quiz.map((v, i) => (
                    <button
                      className="qnum"
                      key={v.id}
                      aria-label={
                        "Question " +
                        (i + 1) +
                        (s.answers[v.id] === undefined
                          ? " unanswered"
                          : " answered")
                      }
                      aria-current={i === s.idx ? "step" : undefined}
                      data-answered={s.answers[v.id] !== undefined}
                      onClick={() => set({ idx: i })}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <div className="row">
                  <Button
                    disabled={!s.idx}
                    onClick={() => set({ idx: s.idx - 1 })}
                  >
                    Previous
                  </Button>
                  <Button
                    disabled={s.idx + 1 === quiz.length}
                    onClick={() => set({ idx: s.idx + 1 })}
                  >
                    Next
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      if (
                        confirm(
                          "Submit quiz with " +
                            stats.unanswered +
                            " unanswered questions?",
                        )
                      )
                        set({ ended: Date.now(), tab: "Performance" });
                    }}
                  >
                    Submit quiz
                  </Button>
                </div>
              </>
            )
          )}
          {!s.demo && (
            <Button
              onClick={() => {
                if (!s.began || confirm("Replace this quiz and its progress?"))
                  regenerate("quiz");
              }}
            >
              Generate a new quiz
            </Button>
          )}
        </div>
      )}
      {s.tab === "Performance" && (
        <div className="panel">
          <h2>Performance</h2>
          {!s.ended ? (
            <>
              <p>
                Complete the quiz to see your score and revision priorities.
              </p>
              <Button onClick={() => set({ tab: "Quiz" })}>Open quiz</Button>
            </>
          ) : (
            <>
              <div className="result">{stats.percent}%</div>
              <p>
                {stats.correct} correct · {stats.incorrect} incorrect ·{" "}
                {stats.unanswered} unanswered ·{" "}
                {Math.round((s.ended - s.began) / 1000)} seconds
              </p>
              <h3>Topic performance</h3>
              {stats.topics.map(([name, t]) => (
                <div key={name}>
                  <label>
                    {name} · {t.correct}/{t.total}
                    <progress value={t.correct} max={t.total} />
                  </label>
                </div>
              ))}
              <p>Strongest topic · {stats.topics.at(-1)?.[0]}</p>
              <h3>Revision priorities</h3>
              <p>
                {missed.length
                  ? "Start with " +
                    stats.topics[0][0] +
                    ". Revisit the cited passages, then retry the missed questions."
                  : "All answers correct. Revisit these concepts later for spaced practice."}
              </p>
              {missed.map((x) => (
                <details key={x.id}>
                  <summary>{x.question}</summary>
                  <p>
                    Your answer · {x.options[s.answers[x.id]] || "Unanswered"}
                  </p>
                  <p>
                    Correct answer ·{" "}
                    <MathText text={x.options[x.correctAnswerIndex]} />
                  </p>
                  <p>
                    <MathText text={x.explanation} /> ·{" "}
                    {x.sourceReference.label}
                  </p>
                </details>
              ))}
              <details>
                <summary>Review all quiz answers</summary>
                {quiz.map((item) => (
                  <article key={item.id}>
                    <h3>{item.question}</h3>
                    <p>
                      Your answer ·{" "}
                      {item.options[s.answers[item.id]] || "Unanswered"}
                    </p>
                    <p>
                      Correct answer ·{" "}
                      <MathText text={item.options[item.correctAnswerIndex]} />
                    </p>
                    <p>
                      <MathText text={item.explanation} /> ·{" "}
                      {item.sourceReference.label}
                    </p>
                  </article>
                ))}
              </details>
              <div className="row">
                {missed.length > 0 && (
                  <Button
                    onClick={() =>
                      update({
                        ...resetQuiz(
                          s,
                          missed.map((x) => x.id),
                        ),
                        mode: "Practice",
                      })
                    }
                  >
                    Practice missed questions
                  </Button>
                )}
                <Button onClick={() => update(resetQuiz(s))}>
                  Retry full quiz
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
