# Verification

Run npm ci, npm run lint, npm run typecheck, npm test, npm run build, npx playwright install chromium, then npm run e2e. On a Linux system lacking browser libraries, use npx playwright install --with-deps chromium. Set CHROMIUM_PATH to use an existing Chromium executable. The Playwright suite starts the production server on loopback port 3124.
Vitest covers validation, passage boundaries, duplicate IDs and questions, citations, deterministic partial scores, session reset, binary file checks and API errors. Integration tests invoke the actual request controller, structured-output helper and validation with the SDK transport mocked. No paid API key is needed. The prompt separation test verifies message boundaries, not universal resistance to prompt injection.
Browser tests use a genuine two-page PDF, a blank PDF, an image-only PDF and an encrypted PDF. They exercise PDF.js in a browser worker, recovery from request errors, offline practice, mobile navigation, answer visibility, final scoring and persistence. Fixtures in tests/fixtures include four disciplines.
For human evaluation, compare each generated answer and formula with its cited passage. Confirm the distractors are mutually exclusive and the difficulty matches the course. Review Uzbek and Russian terminology with a speaker familiar with the subject. Cloud billing, production Redis and the hosted Vercel environment require separate credentialed smoke tests.

## Recorded verification
December 9, 2026, Node 24.22.3. Lint and strict type checking passed. Vitest passed 27 unit and integration cases. Playwright passed seven production-browser cases in Chromium 158, including the offline demo and four real PDF fixtures. The Next.js production build succeeded. The standalone HTML export was opened from disk and a practice answer was verified with network access disabled. Live model quality and a hosted deployment were not verified.

The browser tests generate their password-protected synthetic PDF locally. Before running npm run e2e, install the test helper with `python -m pip install reportlab==4.4.3`.
