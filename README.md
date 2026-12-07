# Webloom AI

Webloom is a clean-slate business operating system for thoughtful, human-led work. This repository starts with the product shell, design system, responsive Command Centre, approval interactions, accessible command palette, and Supabase client boundary.

## Local development

Requirements: Node.js 20.19+ or 22.12+ and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open the URL printed by Vite. The current Command Centre is seeded with local sample data; approval buttons update the local view only. No external messages are sent.

## Supabase configuration

Set these values in `.env.local` when the new project is ready:

```env
VITE_SUPABASE_URL=https://aipftwoiukxdfwpfzwsa.supabase.co
VITE_SUPABASE_ANON_KEY=your-project-publishable-or-anon-key
VITE_DEMO_MODE=true
```

Only the project's publishable/anon key belongs in the browser. Never put a service-role key, database password, or other secret in a `VITE_` variable. Auth and persisted data will be enabled after the database schema and row-level security policies are in place.

## Product principles

- Every external action waits for a human approval.
- The browser uses authenticated user access and row-level security.
- The Windows worker connects outward; it does not expose an inbound port.
- Local AI is the baseline. Cloud AI providers stay optional and behind an adapter.
- Demo content is clearly separated from persisted workspace data.

## First release sequence

1. Authentication, workspace membership, and RLS-protected schema.
2. Task inbox and CRM records with useful filters and empty states.
3. Approval records and audit history, with a server-side approval check before execution.
4. Laptop worker heartbeat and a narrow, authenticated job-claim flow.
5. Local model adapter and content drafting.

See `.env.example` for the safe client-side configuration surface.
