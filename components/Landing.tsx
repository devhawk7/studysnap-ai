import {
  ArrowUpRight,
  ArrowRight,
  Layers,
  BookOpen,
  BrainCircuit,
  ListChecks,
  RotateCcw,
  ChevronRight,
  Play,
  FileText,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
export function Brand() {
  return (
    <span className="brand">
      <span className="logo">
        <Layers size={24} />
      </span>
      StudySnap <small>AI</small>
    </span>
  );
}
function Scatter() {
  return (
    <svg
      viewBox="0 0 130 85"
      aria-label="Illustrative classification boundary separating two groups of points"
      role="img"
    >
      <path d="M10 5v69h112" fill="none" stroke="#b9a8d4" />
      <path
        d="m26 72 72-64"
        stroke="#7960ad"
        strokeWidth="2"
        strokeDasharray="4 4"
      />
      {[
        [19, 29],
        [34, 30],
        [26, 43],
        [44, 19],
        [54, 28],
        [46, 41],
        [60, 13],
        [70, 18],
        [55, 58],
        [73, 51],
        [78, 62],
        [86, 40],
        [92, 55],
        [105, 37],
        [100, 67],
        [113, 49],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="3.8"
          fill={i < 8 ? "#764bd2" : "#43866e"}
        />
      ))}
    </svg>
  );
}
export default function Landing({
  start,
  demo,
}: {
  start: () => void;
  demo?: () => void;
}) {
  const [flip, setFlip] = useState(false);
  return (
    <>
      <section className="hero">
        <div className="heroCopy">
          <span className="eyebrow">
            <span className="dot" /> ACTIVE RECALL STUDIO
          </span>
          <h1>
            Study Smarter.
            <br />
            <em>Remember More.</em>
          </h1>
          <p>
            Transform your lecture notes and PDFs into AI-powered summaries,
            flashcards, and interactive quizzes in seconds.
          </p>
          <div className="row">
            <Button variant="primary" onClick={start}>
              Start Studying <ArrowRight size={17} />
            </Button>
            {demo && (
              <Button onClick={demo}>
                <Play size={15} /> Try Demo
              </Button>
            )}
          </div>
        </div>
        <div className="scene">
          <div className="orbit" />
          <div className="sheet">
            <span className="micro">
              <FileText size={13} /> LECTURE NOTES
            </span>
            <b>Machine learning</b>
            <div className="fakeLines" />
            <Scatter />
          </div>
          <button
            className="previewcard"
            onClick={() => setFlip(!flip)}
            aria-label="Flip preview flashcard"
          >
            <span className="micro">
              <Layers size={14} /> FLASHCARD <span>01 / 10</span>
            </span>
            <strong>
              {flip
                ? "Learning from labeled examples."
                : "What is supervised learning?"}
            </strong>
            <span className="flipCue">
              <RotateCcw size={13} /> {flip ? "See question" : "Flip card"}
            </span>
          </button>
          <span className="star">✳</span>
        </div>
      </section>
      <section id="features">
        <div className="sectionTop">
          <div>
            <span className="eyebrow">STUDY TOOLKIT</span>
            <h2>One lecture, three ways to learn.</h2>
          </div>
        </div>
        <div className="tiles">
          {[
            [
              BookOpen,
              "Summaries",
              "Find the core ideas, definitions, and formulas in your notes.",
              "lilac",
            ],
            [
              Layers,
              "Flashcards",
              "Test one concept at a time and revisit what needs practice.",
              "peach",
            ],
            [
              ListChecks,
              "Practice quizzes",
              "Check your understanding with questions and explanations.",
              "mint",
            ],
          ].map(([Icon, title, desc, color]) => {
            const I = Icon as typeof BookOpen;
            return (
              <button
                key={String(title)}
                className={"tile " + color}
                onClick={start}
              >
                <span className="tileTop">
                  <i>
                    <I />
                  </i>
                  <ArrowUpRight size={19} />
                </span>
                <h3>{String(title)}</h3>
                <p>{String(desc)}</p>
              </button>
            );
          })}
        </div>
      </section>
      <section id="how">
        <span className="eyebrow">HOW IT WORKS</span>
        <h2>From notes to active recall.</h2>
        <div className="steps">
          {[
            [
              FileText,
              "Bring your material",
              "Upload a PDF, including scanned pages, or paste the lecture.",
            ],
            [
              Sparkles,
              "Build your study set",
              "Choose your language, difficulty, and practice size.",
            ],
            [
              BrainCircuit,
              "Practice and revise",
              "Retrieve an answer from memory, then use feedback to focus your next review.",
            ],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof ChevronRight;
            return (
              <article key={String(t)}>
                <I />
                <h3>{String(t)}</h3>
                <p>{String(d)}</p>
              </article>
            );
          })}
        </div>
      </section>
      <section id="team">
        <span className="eyebrow">PROJECT TEAM</span>
        <h2>Team contributions</h2>
        <p>
          API integration, prompt engineering, interface design, testing, and
          documentation.
        </p>
      </section>
    </>
  );
}
