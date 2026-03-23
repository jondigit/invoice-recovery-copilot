# Invoice Recovery Copilot (Standalone)

This is a standalone Next.js app, separate from OPSAI.

## Local run

```bash
cd invoice-recovery-copilot
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment

Create `invoice-recovery-copilot/.env.local`:

```bash
ANTHROPIC_API_KEY=your_key_here
```

Without API key, the app uses fallback templates and still works.

## Deploy today (Vercel)

1. Push repo.
2. In Vercel, create a new project from this repo.
3. Set **Root Directory** to `invoice-recovery-copilot`.
4. Add `ANTHROPIC_API_KEY` env var (optional but recommended).
5. Deploy.
