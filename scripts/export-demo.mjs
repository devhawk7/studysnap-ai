import { build } from "esbuild";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const compiled = await build({
  entryPoints: ["demo/offline.tsx"],
  bundle: true,
  minify: true,
  write: false,
  outdir: "dist",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".css": "empty" },
  logLevel: "silent",
});
const js = compiled.outputFiles
  .find((f) => f.path.endsWith(".js"))
  .text.replace(/<\/script/gi, "<\\/script");
const css = readdirSync(".next/static/css")
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(".next/static/css/" + f, "utf8"))
  .join("\n")
  .replace(
    /url\(\/_next\/static\/media\/([^)]*)\)/g,
    (_, name) =>
      "url(data:application/octet-stream;base64," +
      readFileSync(".next/static/media/" + name).toString("base64") +
      ")",
  );
writeFileSync(
  "StudySnap-Demo.html",
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>StudySnap AI | Offline lecture</title><style>' +
    css +
    ' body{font-family:GeistSans,system-ui,sans-serif}</style></head><body><div id="root"></div><script>' +
    js +
    "</script></body></html>",
);
