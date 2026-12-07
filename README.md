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

The new `webloom-ai` project (`uvatqjeljhfsorjtdman`) is configured locally in the ignored `.env.local` file. If you need to reconnect it, use:

```env
VITE_SUPABASE_URL=https://uvatqjeljhfsorjtdman.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-project-publishable-key
VITE_DEMO_MODE=false
```

Only the project's publishable key belongs in browser configuration. Never put a service-role key, database password, or other secret in a `VITE_` variable. Sign-up provisions a personal workspace; workspace-scoped RLS protects records. Existing empty workspaces show empty states rather than fabricated business metrics.

## Product principles

- Every external action waits for a human approval.
- The browser uses authenticated user access and row-level security.
- The Windows worker connects outward; it does not expose an inbound port.
- Local AI is the baseline. Cloud AI providers stay optional and behind an adapter.
- Demo content is clearly separated from persisted workspace data.

## Local AI and laptop worker

The authenticated workspace includes an AI Employee draft queue and laptop health/pairing view. The Windows worker connects outbound over HTTPS; pairing codes expire in 10 minutes and are stored as hashes. Its session token is stored as a hash in Supabase and encrypted with Windows DPAPI in the current user's `%LOCALAPPDATA%` folder. No inbound port is opened.

See [`worker/README.md`](worker/README.md) for Windows setup. The starter local model is Ollama [`qwen2.5:1.5b`](https://ollama.com/library/qwen2.5), about 1 GB in Ollama's current catalog. It runs locally through [Ollama's generate API](https://docs.ollama.com/api/generate); the worker only sends task input and results through the Supabase project. The laptop must stay awake for work to run. This is not an always-on cloud worker. The worker only drafts task plans; it cannot browse files, run commands, or send/publish anything.

## First release sequence

1. Authentication, workspace membership, and RLS-protected schema. (Implemented.)
2. Live task inbox, CRM records, approval queue, and activity history. (Initial version implemented.)
3. Laptop pairing, health, and a narrow authenticated local draft queue. (Initial version implemented.)
4. Expand the AI Employee from local task plans into user-reviewed workflows.

Approval decisions are persisted and audited, but no external sending/publishing executor is connected. Do not treat an approval record as an executed action. More AI Employee workflows and local/cloud model adapters remain future work.

See `.env.example` for the safe client-side configuration surface.
