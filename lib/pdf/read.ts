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
    stopAtErrors: true,
  });
  const cancel = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    signal.throwIfAborted();
    const pdf = await task.promise;
    if (pdf.numPages > 500)
      throw Error("Split documents with more than 500 pages.");
    const out: Segment[] = [];
    let size = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      signal.throwIfAborted();
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((x) => ("str" in x ? x.str : ""))
        .join(" ")
        .trim();
      size += text.length;
      if (size > 160000)
        throw Error("Split this document into smaller chapters.");
      if (text) out.push({ ref: "Page " + i, text });
      page.cleanup();
    }
    if (!out.length)
      throw Error(
        "No readable text. Run OCR on the scanned PDF and try again.",
      );
    return out;
  } catch (e) {
    if (e instanceof Error && e.name === "PasswordException")
      throw Error("This PDF is password-protected. Upload an unlocked copy.");
    throw e;
  } finally {
    signal.removeEventListener("abort", cancel);
    await task.destroy();
  }
}
