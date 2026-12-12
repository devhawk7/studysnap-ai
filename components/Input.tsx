import { useRef, useState } from "react";
import { Upload, FileText, Clipboard, ArrowRight, X } from "lucide-react";
import {
  defaults,
  paragraphs,
  type Input as Payload,
  type Pref,
} from "@/lib/schema";
import { sampleSegments } from "@/lib/demo";
import { Button } from "./ui/button";
export default function InputForm({
  submit,
  limit,
  notify,
}: {
  submit: (
    read: (
      s: AbortSignal,
      progress: (message: string) => void,
    ) => Promise<Payload["segments"]>,
    source: string,
    p: Pref,
  ) => void;
  limit: number;
  notify: (s: string) => void;
}) {
  const [method, setMethod] = useState("Paste notes"),
    [notes, setNotes] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [prefs, setPrefs] = useState(defaults);
  const [range, setRange] = useState(""),
    [mode, setMode] = useState("auto"),
    [language, setLanguage] = useState("eng"),
    [password, setPassword] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  function choose(f?: File) {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) || f.size > limit * 1048576) {
      notify("Choose a PDF up to " + limit + " MB.");
      return;
    }
    setRange("");
    setPassword("");
    setFile(f);
  }
  function go() {
    if (method === "Paste notes") {
      if (notes.length > 160000)
        return notify(
          "Split notes longer than 160,000 characters into chapters.",
        );
      if (notes.trim().length < 100 || notes.trim().split(/\s+/).length < 16)
        return notify("Add at least 100 characters and 16 words.");
      submit(async () => paragraphs(notes), "Pasted lecture notes", prefs);
    } else if (file)
      submit(
        async (signal, progress) =>
          (await import("@/lib/pdf/read")).readPdf(file, limit, signal, {
            progress,
            mode,
            language,
            range,
            password,
          }),
        file.name,
        prefs,
      );
    else notify("Choose a PDF first.");
  }
  return (
    <section className="formPage">
      <span className="eyebrow">NEW STUDY SET</span>
      <h1>Bring your lecture.</h1>
      <p>Choose your source and customize your study materials.</p>
      <div className="panel">
        <div className="tabs">
          {["Paste notes", "Upload PDF"].map((m) => (
            <button
              key={m}
              aria-pressed={method === m}
              onClick={() => setMethod(m)}
            >
              {m}
            </button>
          ))}
        </div>
        {method === "Paste notes" ? (
          <>
            <label htmlFor="notes">Lecture notes</label>
            <textarea
              id="notes"
              maxLength={160000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paste a lecture, chapter, or class notes here…"
            />
            <small>
              {notes.length} characters ·{" "}
              {notes.trim() ? notes.trim().split(/\s+/).length : 0} words
            </small>
            <div className="row">
              <Button
                onClick={() =>
                  setNotes(sampleSegments.map((x) => x.text).join("\n\n"))
                }
              >
                Example notes
              </Button>
              <Button
                onClick={async () => {
                  try {
                    setNotes(await navigator.clipboard.readText());
                  } catch {
                    notify("Use Ctrl+V or your device paste command.");
                  }
                }}
              >
                <Clipboard size={15} /> Paste
              </Button>
              <Button variant="quiet" onClick={() => setNotes("")}>
                Clear
              </Button>
            </div>
          </>
        ) : (
          <div
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              choose(e.dataTransfer.files[0]);
            }}
          >
            <Upload />
            <h3>{file ? file.name : "Drop your lecture PDF here"}</h3>
            <small>
              {file
                ? (file.size / 1048576).toFixed(2) + " MB"
                : "Text or scanned PDF · Up to " + limit + " MB"}
            </small>
            <input
              ref={picker}
              aria-label="Lecture PDF"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
              hidden
            />
            <div className="row">
              <Button onClick={() => picker.current?.click()}>
                <FileText size={15} />
                {file ? "Replace PDF" : "Choose PDF"}
              </Button>
              {file && (
                <Button onClick={() => setFile(null)}>
                  <X size={15} />
                  Remove
                </Button>
              )}
            </div>
          </div>
        )}
        {method === "Upload PDF" && (
          <>
            <div className="settings">
              <label>
                Pages (optional)
                <input
                  style={{
                    width: "100%",
                    padding: 10,
                    border: "1px solid #aaa",
                    borderRadius: 8,
                  }}
                  placeholder="All pages or 1-20"
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                />
              </label>
              <label>
                Text recognition
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="auto">Automatic</option>
                  <option value="all">Scan every page</option>
                  <option value="off">Embedded text only</option>
                </select>
              </label>
              <label>
                Scan language
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="eng">English</option>
                  <option value="rus">Russian</option>
                  <option value="uzb">Uzbek (Latin)</option>
                </select>
              </label>
            </div>
            <details>
              <summary>Password-protected PDF</summary>
              <label>
                PDF password{" "}
                <input
                  type="password"
                  autoComplete="off"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>{" "}
              Used only on this device.
            </details>
            <p>
              Automatic mode reads scanned pages when little text is available.
              For images with captions, choose Scan every page. Check formulas
              and diagrams against the PDF.
            </p>
          </>
        )}
        <h2>Generation preferences</h2>
        <div className="settings">
          {Object.entries({
            difficulty: ["Easy", "Medium", "Hard", "Mixed"],
            length: ["Short", "Standard", "Detailed"],
            cards: [5, 10, 15, 20],
            questions: [5, 10, 15, 20],
            language: ["Auto-detect", "English", "Uzbek", "Russian"],
          }).map(([k, choices]) => (
            <label key={k}>
              {
                {
                  difficulty: "Difficulty",
                  length: "Summary length",
                  cards: "Flashcards",
                  questions: "Quiz questions",
                  language: "Output language",
                }[k]
              }
              <select
                value={prefs[k as keyof Pref]}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    [k]: ["cards", "questions"].includes(k)
                      ? Number(e.target.value)
                      : e.target.value,
                  })
                }
              >
                {choices.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p className="sub">
          Generating sends extracted text to OpenAI. Saved sessions and source
          text stay in this browser until you delete them.
        </p>
        <Button variant="primary" onClick={go}>
          Generate study set <ArrowRight size={16} />
        </Button>
      </div>
    </section>
  );
}
