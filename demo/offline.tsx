import { createRoot } from "react-dom/client";
import { useState } from "react";
import { Brand } from "../components/Landing";
import Workspace from "../components/Workspace";
import { sample, sampleSegments } from "../lib/demo";
import { defaults } from "../lib/schema";
import { createSession, sessionSchema, type Session } from "../lib/session";
const key = "studysnap.offline.demo";
const fresh = () =>
  createSession(
    sample,
    "Machine learning · sample lecture",
    sampleSegments,
    defaults,
    true,
  );
function Demo() {
  const [s, set] = useState<Session>(() => {
    try {
      const saved = sessionSchema.safeParse(
        JSON.parse(localStorage.getItem(key) || "null"),
      );
      if (saved.success) return saved.data;
    } catch {}
    return fresh();
  });
  const [message, notify] = useState("");
  function update(v: Session) {
    set(v);
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {
      notify(
        "Local storage is unavailable. Keep this tab open or export your session.",
      );
    }
  }
  return (
    <>
      <header>
        <div className="headerInner">
          <Brand />
          <button
            onClick={() => {
              if (confirm("Clear your offline sample session?")) {
                try {
                  localStorage.removeItem(key);
                } catch {}
                set(fresh());
              }
            }}
          >
            Reset demo
          </button>
        </div>
      </header>
      <main>
        <Workspace
          s={s}
          update={update}
          regenerate={() => {}}
          notify={notify}
        />
      </main>
      {message && (
        <button className="toast" onClick={() => notify("")}>
          {message} · Dismiss
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
