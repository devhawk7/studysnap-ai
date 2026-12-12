# StudySnap AI

**Turn Your Notes Into Knowledge.** Students upload a text-based PDF or paste lecture notes, choose practice settings, and receive a source-linked summary, recall deck and interactive quiz. The sample lecture works without credentials.

![StudySnap home](docs/home.png)

## Start locally

Use Node.js 24 LTS. Open a terminal in the project directory.

```bash
npm ci
npm run dev
```

Open the address printed by Next.js and choose **Try Demo**. For live generation, copy .env.example to .env.local, configure the server key and model, and restart. On Windows use `Copy-Item .env.example .env.local`. To present offline without installing Node, open the supplied StudySnap-Demo.html in a browser. Regenerate this file after a build with npm run demo:export.

## Student workflow

1. Paste lecture text, use clipboard input, or drop a PDF within the displayed size limit. Set the output language, summary length, item counts and difficulty.
2. Generate a set, open the summary, inspect concepts and references, and copy or export the material.
3. Flip flashcards, shuffle them, rate recall, and practice the review deck.
4. Take a practice quiz for immediate explanations, or use a timed or untimed exam. Submit for deterministic scoring, topic-level results and targeted retries.
5. Resume or delete sessions from Study history. Overview exports the complete session as JSON. Section regeneration reuses the original source.

## Stack and layout

Next.js App Router, React, strict TypeScript, Tailwind, a local shadcn-style button primitive, Framer Motion, Lucide, PDF.js, Zod, KaTeX, the OpenAI SDK and Upstash rate limiting. GitHub Actions runs the verification commands.

| Directory                       | Contents                                                   |
| ------------------------------- | ---------------------------------------------------------- |
| app/                            | Server page, theme, API endpoints, layout                  |
| components/                     | Landing, input, accessible controls, study workspace       |
| lib/                            | Schemas, scoring, demo, persistence types                  |
| lib/ai/, lib/prompts/, lib/pdf/ | Provider, controller, prompts and browser extraction       |
| tests/                          | Unit, integration, browser tests and fixtures              |
| demo/, scripts/                 | Standalone presentation entry, export and worker setup     |
| docs/                           | Architecture, API, prompts, deployment, QA and demo script |

## Environment

| Variable                                         | Default or purpose                                              |
| ------------------------------------------------ | --------------------------------------------------------------- |
| OPENAI_API_KEY                                   | Server-only live API credential                                 |
| OPENAI_MODEL                                     | gpt-5.4-mini, configurable structured-output-capable chat model |
| MAX_PDF_SIZE_MB                                  | 50 by default, configurable from 1 to 100                                      |
| MAX_INPUT_TOKENS                                 | 24000, token budget for serialized source passages              |
| MAX_OUTPUT_TOKENS                                | 16000, maximum output tokens per final call                     |
| RATE_LIMIT_REQUESTS                              | 8 requests per client per ten minutes                           |
| DEMO_MODE_ENABLED                                | true, expose the sample lecture                                 |
| UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN | Shared rate limiter for production AI requests                  |

## Cost

At standard GPT-5.4 mini rates of $0.75 per million uncached input tokens and $4.50 per million output tokens, an example request using 6,000 input tokens including instructions and schema, and 4,000 billed output tokens, costs **$0.0225**. One hundred such requests cost about $2.25. This is an estimate. An incomplete or invalid result can trigger one additional paid request. Retries and regeneration are separately billed, and actual token counts vary. Demo and mocked tests incur no model usage. [OpenAI model pricing](https://developers.openai.com/api/docs/models/gpt-5.4-mini)

## Architecture, endpoints and deployment

The browser converts a PDF into ordered page passages. Notes become numbered paragraphs. Server-side generation checks request bounds, rate limits and trusted preferences, then generates structured JSON. Zod and semantic checks run before the workspace accepts results. Scoring and saved study progress run locally. See the [architecture diagram](docs/ARCHITECTURE.md), [HTTP API](docs/API.md), [prompt design](docs/PROMPT_ENGINEERING.md) and [GitHub and Vercel deployment instructions](docs/DEPLOYMENT.md).

## Verification and presentation

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

See [test coverage](docs/TESTING.md) and the [four-minute presentation script](docs/DEMO_SCRIPT.md).

## Privacy, limits and future work

Real generation sends extracted text to OpenAI. Documents and generated sets are stored in this browser's local storage. Delete a session from history on shared devices. Server code avoids logging lecture text or credentials. Invalid documents, unsupported counts, API refusal, timeouts and missing configuration surface as errors. Browser storage quotas vary. Use export before clearing browser data. The full application requires an initial page load before offline demo use. The browser recognizes scans locally in English, Russian and Latin-script Uzbek. Choose a page range for large documents. Passwords stay local. Mixed image/text pages and columns may require manual source review. Source checking verifies references and snippets, while academic correctness still requires review. Exam answers reside in client state, suitable for self-study. Future improvements include lecturer-verified evaluation sets, semantic duplication checks and spaced-repetition scheduling.

## Team contributions

Backend integration, academic prompt design, frontend development, QA, documentation and presentation preparation.

Released under the MIT License.

The browser tests generate their password-protected synthetic PDF locally. Before running npm run e2e, install the test helper with `python -m pip install reportlab==4.4.3`.
