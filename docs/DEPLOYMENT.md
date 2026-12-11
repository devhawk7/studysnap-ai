# GitHub and Vercel

Use Node.js 24 LTS and npm. From the extracted studysnap-ai directory:

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

To publish under your own GitHub account, sign in to GitHub CLI and run:

```bash
gh auth login
git init -b main
git add .
git diff --cached --stat
git commit -m "Build StudySnap AI study studio"
gh repo create studysnap-ai --public --source=. --remote=origin --push
```

Choose a new repository name if the name is already taken. Real env files, build output, node_modules and test reports are ignored.

In Vercel, select Add New → Project → Import the GitHub repository. Select the Next.js preset, the repository root, Node 24, the npm ci install command and npm run build. Leave the output directory managed by Next.js. Set the environment values in .env.example in Project Settings → Environment Variables. Select production and the previews where live generation should be enabled. Redeploy after changing build-time configuration such as the demo flag. For production AI generation, provision an Upstash Redis REST database and configure both REST variables. This stores short-lived hashed client rate-limit counters. The demo and health endpoint work independently of these services.
The function declares a 180-second maximum duration. Use a hosting configuration supporting that duration. On shorter runtimes, use smaller chapters. Vercel provides the HTTPS address after successful deployment. Verify /api/health, try the sample lecture, and submit expendable educational material to verify provider billing, credentials and rate limiting. Production intentionally declines live requests when shared rate limiting is unavailable.
Set an OpenAI project spending alert and review model access. Never add an API key to a client-prefixed variable, public repository, screenshot, ZIP or demo recording.

The browser tests generate their password-protected synthetic PDF locally. Before running npm run e2e, install the test helper with `python -m pip install reportlab==4.4.3`.
