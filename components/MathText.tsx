import katex from "katex";
import "katex/dist/katex.min.css";
export default function MathText({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)
        .map((s, i) =>
          s.startsWith("$") && s.endsWith("$") ? (
            <span
              key={i}
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(s.replace(/^\$\$?|\$\$?$/g, ""), {
                  trust: false,
                  strict: "ignore",
                  throwOnError: false,
                  displayMode: s.startsWith("$$"),
                  maxExpand: 500,
                  maxSize: 20,
                }),
              }}
            />
          ) : (
            <span key={i}>{s}</span>
          ),
        )}
    </>
  );
}
