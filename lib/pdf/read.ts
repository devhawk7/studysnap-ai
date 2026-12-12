import type { Segment } from "../schema";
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
    let size = 0;
    for (let i = start; i <= end; i++) {
      signal.throwIfAborted();
      options.progress?.("Reading page " + i + " of " + end);
      const page = await pdf.getPage(i);
      const content = await page.getTextContent().catch(() => ({ items: [] }));
      let text = content.items
        .map((x) => ("str" in x ? x.str : ""))
        .join(" ")
        .trim();
      if (
        options.mode === "all" ||
        (options.mode !== "off" &&
          ((text.match(/\p{L}/gu)?.length ?? 0) < 50 || text.includes("�")))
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
          if (
            scanned &&
            (options.mode === "all" ||
              scanned.length > text.length ||
              text.includes("�"))
          )
            text = scanned;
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
    return out;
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
