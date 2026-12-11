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
The server bounds request bytes, validates settings, checks the model input budget, rate limits live calls, and supplies an abort signal. It sends ordinary sources in one generation request. For long sources, ordered token-bounded groups first yield validated verbatim extracts. The final generation sees extracts from every group. Missing coverage causes a visible failure.
The same React workspace handles validated AI output and a bundled, authored lecture. Quiz state is independent of card ratings. Objective scoring is a pure function. The session contains source passages to enable regeneration. History is local to this origin and browser profile.
The public interface has a reduced-motion theme, locally served Geist fonts, and a PDF parser loaded only on demand. The demo workspace ships with the initial client so a loaded tab continues offline.
