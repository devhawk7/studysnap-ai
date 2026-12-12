# Architecture

```mermaid
flowchart TD
    A[PDF] --> B[Browser PDF.js worker]
    B --> C[Numbered source passages]
    D[Pasted notes] --> C
    C --> E[Next.js generation route]
    E --> F[Shared rate limiter]
    F --> G[OpenAI provider and structured output]
    G --> H[Schema and source validation]
    H --> I[Study workspace]
    J[Bundled sample lecture] --> I
    I --> K[Browser session history]
```

The browser reads PDFs locally. Each readable page maps to its original page number. Pasted notes use blank-line-delimited paragraphs. The client submits only the passage list and preferences. PDF content stays out of server storage and serverless upload limits.
The server bounds request bytes, validates settings, checks the model input budget, rate limits live calls, and supplies an abort signal. The server sends all selected passages directly in one structured generation request. It retries once for incomplete or invalid output, retaining the original labels. The browser loads local Tesseract assets for sparse or scanned pages. Passwords and page images stay in the browser. Select a page range for documents that exceed the input budget.
The same React workspace handles validated AI output and a bundled, authored lecture. Quiz state is independent of card ratings. Objective scoring is a pure function. The session contains source passages to enable regeneration. History is local to this origin and browser profile.
The public interface has a reduced-motion theme, locally served Geist fonts, and a PDF parser loaded only on demand. The demo workspace ships with the initial client so a loaded tab continues offline.
