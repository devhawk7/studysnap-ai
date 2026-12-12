import type { Segment } from "../schema";
// Test the displayed area, not bitmap resolution: lecture logos can be high resolution.
async function hasFigure(
  page: import("pdfjs-dist").PDFPageProxy,
  ops: typeof import("pdfjs-dist").OPS,
) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const view = page.getViewport({ scale: 1 });
  const stack: number[] = [];
  let area = 1;
  for (let i = 0; i < fnArray.length; i++) {
    const op = fnArray[i];
    if (op === ops.save) stack.push(area);
    if (op === ops.restore) area = stack.pop() ?? 1;
    if (op === ops.transform) {
      const [a, b, c, d] = argsArray[i];
      area *= Math.abs(a * d - b * c);
    }
    if (
      (op === ops.paintImageXObject || op === ops.paintInlineImageXObject) &&
      area >= view.width * view.height * 0.12
    )
      return true;
  }
  return false;
}
function mergeText(text: string, scan: string, margins: Set<string>) {
  const key = (s: string) =>
    s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "");
  const original = key(text);
  const extra = scan
    .split(/\n+/)
    .map((x) => x.trim())
    .filter((line) => {
      const k = key(line);
      // OCR often joins a known footer with a logo and slide number.
      if (
        Array.from(margins).some(
          (m) => key(m).length >= 12 && k.includes(key(m)),
        )
      )
        return false;
      return k.length >= 3 && !original.includes(k);
    });
  return [text, ...new Set(extra)].filter(Boolean).join("\n");
}
export function checkPdf(bytes: Uint8Array, limit = 10) {
  if (bytes.byteLength > limit * 1024 * 1024)
    throw Error("PDF exceeds the " + limit + " MB limit.");
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-")
    throw Error("Choose a valid PDF file.");
}
export async function readPdf(
  file: File,
  limit: number,
  signal: AbortSignal,
  options: {
    progress?: (s: string) => void;
    mode?: string;
    language?: string;
    range?: string;
    password?: string;
  } = {},
): Promise<Segment[]> {
  if (file.size > limit * 1024 * 1024)
    throw Error("PDF exceeds the file size limit.");
  const data = new Uint8Array(await file.arrayBuffer());
  checkPdf(data, limit);
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    stopAtErrors: false,
    password: options.password || undefined,
  });
  let worker: import("tesseract.js").Worker | undefined;
  let interrupt: (() => void) | undefined;
  const cancel = () => {
    interrupt?.();
    void worker?.terminate();
    void task.destroy();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    signal.throwIfAborted();
    const pdf = await task.promise;
    const raw = options.range?.trim();
    const bounds = raw ? raw.match(/^(\d+)\s*(?:[-–]\s*(\d+))?$/) : null;
    const start = raw ? Number(bounds?.[1]) : 1,
      end = raw ? Number(bounds?.[2] ?? bounds?.[1]) : pdf.numPages;
    if (
      !Number.isInteger(start) ||
      start < 1 ||
      end < start ||
      end > pdf.numPages
    )
      throw Error(
        "Choose a page or range within pages 1–" + pdf.numPages + ".",
      );
    if (end - start >= 500) throw Error("Select up to 500 pages at a time.");
    const out: Segment[] = [];
    const margins = new Map<string, Set<string>>();
    let size = 0;
    for (let i = start; i <= end; i++) {
      signal.throwIfAborted();
      options.progress?.("Reading page " + i + " of " + end);
      const page = await pdf.getPage(i);
      const content = await page.getTextContent().catch(() => ({ items: [] }));
      const view = page.getViewport({ scale: 1 });
      let body = "";
      const lines: string[] = [];
      const margin = new Set<string>();
      margins.set("Page " + i, margin);
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y =
          view.convertToViewportPoint(item.transform[4], item.transform[5])[1] /
          view.height;
        if (y > 0.91 && /^\d+$/.test(item.str.trim())) continue;
        if (y > 0.91 && item.str.trim().length >= 5) {
          const footer = item.str.trim().replace(/[ \t]+/g, " ");
          margin.add(footer);
          lines.push("\n" + footer + "\n");
          continue;
        }
        if (y > 0.16 && y < 0.91) body += " " + item.str;
        lines.push(item.str.trim() + (item.hasEOL ? "\n" : " "));
      }
      let text = lines
        .join("")
        .replace(/[ \t]+/g, " ")
        .trim();
      const sparse = (body.match(/\p{L}/gu)?.length ?? 0) < 45;
      const figure =
        options.mode === "auto" || !options.mode
          ? await hasFigure(page, pdfjs.OPS).catch(() => false)
          : false;
      if (
        options.mode === "all" ||
        (options.mode !== "off" && (figure || sparse || text.includes("�")))
      ) {
        options.progress?.("Recognizing text on page " + i + " of " + end);
        try {
          if (!worker) {
            const { createWorker } = await import("tesseract.js");
            const root = location.origin + "/ocr";
            worker = await createWorker(options.language || "eng", 1, {
              workerPath: root + "/worker.min.js",
              langPath: root,
              corePath: root,
              workerBlobURL: false,
              errorHandler: () => {},
            });
          }
          signal.throwIfAborted();
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(3, 1900 / Math.max(base.width, base.height)),
          });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;
          // Invert dark slides before recognition so pale syntax highlighting is legible.
          const ctx = canvas.getContext("2d")!;
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const rgba = pixels.data;
          let dark = 0;
          for (let j = 0; j < rgba.length; j += 64)
            if (rgba[j] + rgba[j + 1] + rgba[j + 2] < 330) dark++;
          if (dark > rgba.length / 128) {
            for (let j = 0; j < rgba.length; j += 4) {
              const v =
                255 -
                Math.min(
                  255,
                  Math.max(
                    0,
                    Math.max(rgba[j], rgba[j + 1], rgba[j + 2]) - 30,
                  ) * 1.6,
                );
              rgba[j] = rgba[j + 1] = rgba[j + 2] = v;
            }
            ctx.putImageData(pixels, 0, 0);
          }
          const interruption = new Promise<never>((_, reject) => {
            interrupt = () => reject(signal.reason);
          });
          signal.throwIfAborted();
          const result = await Promise.race([
            worker.recognize(canvas),
            interruption,
          ]);
          interrupt = undefined;
          canvas.width = canvas.height = 0;
          const scanned = result.data.text.trim();
          if (scanned && (result.data.confidence >= 30 || !text))
            text =
              options.mode === "all" || text.includes("�")
                ? scanned
                : mergeText(text, scanned, margin);
        } catch {
          signal.throwIfAborted();
          throw Error(
            "OCR failed on page " +
              i +
              ". Check your connection or select embedded text only.",
          );
        }
      }
      size += text.length;
      if (size > 160000)
        throw Error("Choose a smaller page range for this lecture.");
      if (text) out.push({ ref: "Page " + i, text });
      page.cleanup();
    }
    if (!out.length)
      throw Error(
        "No readable text. Try OCR with Scan every page and the correct scan language.",
      );
    // Suppress repeated footer strings only when they occur in the margin on many pages.
    if (out.length >= 6) {
      const frequencies = new Map<string, number>();
      for (const margin of margins.values())
        for (const line of margin)
          frequencies.set(line, (frequencies.get(line) ?? 0) + 1);
      for (const p of out) {
        const margin = margins.get(p.ref);
        p.text = p.text
          .split("\n")
          .filter(
            (line) =>
              !margin?.has(line.trim()) ||
              (frequencies.get(line.trim()) ?? 0) < out.length * 0.65,
          )
          .join("\n")
          .trim();
      }
    }
    const readable = out.filter((p) => p.text);
    if (!readable.length)
      throw Error(
        "Only repeated page footers were found. Try OCR with Scan every page.",
      );
    return readable;
  } catch (e) {
    if (e instanceof Error && e.name === "PasswordException")
      throw Error("Enter the correct password under Password-protected PDF.");
    throw e;
  } finally {
    signal.removeEventListener("abort", cancel);
    await worker?.terminate();
    await task.destroy();
  }
}
