# Tathiq

Helps Indian families record their complete medical history before they buy health insurance. See `CLAUDE.md` for the product brief and working rules.

## Run it locally

Needs Node 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Then open http://localhost:3000.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Quality checks for the AI

These call the real providers, so they cost a little each run. Results are written to `evals/results/`.

```bash
npm run evals
```

## Database

Tables and access rules live in `supabase/migrations/`. Nothing is configured only in a dashboard. Apply them to the linked hosted project with `supabase db push`.
