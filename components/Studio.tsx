"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  History,
  Menu,
  Moon,
  Sun,
  Trash2,
  X,
  LoaderCircle,
} from "lucide-react";
import Landing, { Brand } from "./Landing";
import InputForm from "./Input";
import Workspace from "./Workspace";
import { sample, sampleSegments } from "@/lib/demo";
import {
  createSession,
  sessionSchema,
  resetQuiz,
  type Session,
} from "@/lib/session";
import {
  defaults,
  type Pref,
  type Segment,
  type Study,
  validateResult,
} from "@/lib/schema";
import { Button } from "./ui/button";
const storage = "studysnap.sessions.v1";
export default function Studio({
  demoEnabled,
  pdfLimit,
}: {
  demoEnabled: boolean;
  pdfLimit: number;
}) {
  const [view, setView] = useState("home"),
    [dark, setDark] = useState(false),
    [menu, setMenu] = useState(false),
    [history, setHistory] = useState<Session[]>([]),
    [active, setActive] = useState(""),
    [stage, setStage] = useState(""),
    [message, notify] = useState(""),
    [failure, setFailure] = useState("");
  const controller = useRef<AbortController | null>(null),
    retry = useRef<(() => void) | null>(null);
  const current = history.find((s) => s.id === active);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || "[]");
      if (Array.isArray(saved))
        setHistory(
          saved.flatMap((x) => {
            const s = sessionSchema.safeParse(x);
            return s.success ? [s.data] : [];
          }),
        );
      setDark(localStorage.getItem("studysnap.theme") === "dark");
    } catch {
      notify("Saved history could not be read.");
    }
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 5000);
      return () => clearTimeout(t);
    }
  }, [message]);
  const persist = useCallback((next: Session[]) => {
    setHistory(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      notify(
        "Browser storage is full or disabled. Export this session before leaving.",
      );
    }
  }, []);
  function save(s: Session) {
    persist([s, ...history.filter((x) => x.id !== s.id)]);
    setActive(s.id);
  }
  function nav(v: string) {
    setView(v);
    setMenu(false);
    setFailure("");
    window.scrollTo(0, 0);
  }
  function demo() {
    const s = createSession(
      sample,
      "Machine learning · sample lecture",
      sampleSegments,
      defaults,
      true,
    );
    save(s);
    nav("workspace");
  }
  async function run(
    read: (
      signal: AbortSignal,
      progress: (message: string) => void,
    ) => Promise<Segment[]>,
    source: string,
    prefs: Pref,
    section: "all" | "summary" | "quiz" | "flashcards" = "all",
  ) {
    if (controller.current) return;
    setFailure("");
    retry.current = () => void run(read, source, prefs, section);
    const ac = new AbortController();
    controller.current = ac;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      setStage("Reading your source");
      const segments = await read(ac.signal, setStage);
      timer = setTimeout(() => ac.abort("timeout"), 175000);
      ac.signal.throwIfAborted();
      setStage(
        section === "all"
          ? "Generating your summary, flashcards, and quiz"
          : "Generating your " + section,
      );
      const input = { segments, preferences: prefs, section };
      const res = await fetch(
        "/api/study/" + (section === "all" ? "generate" : "regenerate"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          signal: ac.signal,
        },
      );
      const json = await res.json().catch(() => {
        throw Error(
          "The server interrupted generation. Try a smaller page range.",
        );
      });
      if (!res.ok) throw Error(json.error || "Request failed");
      const result = validateResult(json.data, input);
      if (section === "all")
        save(createSession(result as Study, source, segments, prefs));
      else if (current) {
        let updated = { ...current, data: { ...current.data, ...result } };
        if (section === "quiz") updated = resetQuiz(updated);
        if (section === "flashcards")
          updated = {
            ...updated,
            order: updated.data.flashcards.map((x) => x.id),
            marks: {},
            onlyReview: false,
            position: 0,
          };
        save(updated);
      }
      nav("workspace");
    } catch (e) {
      if (ac.signal.aborted)
        setFailure(
          ac.signal.reason === "timeout"
            ? "Generation timed out. Try a shorter lecture."
            : "Generation cancelled. Your source is still available.",
        );
      else
        setFailure(
          e instanceof Error ? e.message : "Generation failed. Please retry.",
        );
    } finally {
      clearTimeout(timer);
      controller.current = null;
      setStage("");
    }
  }
  function anchor(id: string) {
    nav("home");
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
  }
  return (
    <>
      <header inert={!!stage}>
        <div className="headerInner">
          <button
            className="brandbtn"
            aria-label="StudySnap home"
            onClick={() => nav("home")}
          >
            <Brand />
          </button>
          <nav className={menu ? "open" : ""}>
            <button onClick={() => anchor("features")}>Features</button>
            <button onClick={() => anchor("how")}>How it works</button>
            <button onClick={() => anchor("team")}>Team</button>
          </nav>
          <div className="navActions">
            <button
              title="Study history"
              aria-label="Study history"
              onClick={() => nav("history")}
            >
              <History size={19} />
            </button>
            <button
              title="Toggle theme"
              aria-label="Toggle theme"
              onClick={() => {
                setDark(!dark);
                try {
                  localStorage.setItem(
                    "studysnap.theme",
                    dark ? "light" : "dark",
                  );
                } catch {}
              }}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Button variant="primary" onClick={() => nav("input")}>
              New study set <ArrowRight size={15} />
            </Button>
            <button
              className="hamb"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main inert={!!stage}>
        {failure && (
          <div className="error" role="alert">
            {failure} <Button onClick={() => retry.current?.()}>Retry</Button>
            <Button onClick={() => setFailure("")}>Dismiss</Button>
          </div>
        )}
        {view === "home" && (
          <Landing
            start={() => nav("input")}
            demo={demoEnabled ? demo : undefined}
          />
        )}
        <div hidden={view !== "input"}>
          <InputForm submit={run} limit={pdfLimit} notify={notify} />
        </div>
        {view === "workspace" && current && (
          <Workspace
            key={current.id}
            s={current}
            update={save}
            notify={notify}
            regenerate={(section) =>
              void run(
                async () => current.segments,
                current.source,
                current.prefs,
                section,
              )
            }
          />
        )}{" "}
        {view === "history" && (
          <section>
            <span className="eyebrow">YOUR LIBRARY</span>
            <h1>Study history</h1>
            {history.length === 0 ? (
              <div className="panel">
                <BookOpen />
                <h3>No saved sessions yet.</h3>
                <Button onClick={() => nav("input")}>Create a study set</Button>
              </div>
            ) : (
              history.map((s) => (
                <div className="historyItem" key={s.id}>
                  <button
                    onClick={() => {
                      setActive(s.id);
                      nav("workspace");
                    }}
                  >
                    <b>{s.data.title}</b>
                    <small>
                      {s.demo ? "Sample lecture" : s.source} ·{" "}
                      {s.data.quiz.length} questions
                    </small>
                  </button>
                  <button
                    title="Delete session"
                    aria-label={"Delete " + s.data.title}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Delete this session and its saved source from this browser?",
                        )
                      )
                        persist(history.filter((x) => x.id !== s.id));
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))
            )}
          </section>
        )}
      </main>
      <footer inert={!!stage}>
        <Brand />
        <span>Turn Your Notes Into Knowledge.</span>
      </footer>
      {message && (
        <div className="toast" role="status">
          {message}
          <button aria-label="Dismiss notification" onClick={() => notify("")}>
            <X size={15} />
          </button>
        </div>
      )}
      {stage && (
        <dialog
          open
          aria-label="Processing"
          className="processing"
          onKeyDown={(e) => {
            if (e.key === "Escape") controller.current?.abort();
          }}
        >
          <div className="panel">
            <LoaderCircle className="spin" />
            <h2>{stage}</h2>
            <div className="skeleton" />
            <Button autoFocus onClick={() => controller.current?.abort()}>
              Cancel request
            </Button>
          </div>
        </dialog>
      )}
    </>
  );
}
