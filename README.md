# INTERVIEWIQ — AI-Powered Interview Preparation & Simulation

> **Live Web App:** [interviewiq-nine-nu.vercel.app](https://interviewiq-nine-nu.vercel.app) · **Source Code:** [Gauravchaudhary76/interviewiq](https://github.com/Gauravchaudhary76/interviewiq) · **Author:** [Gaurav Chaudhary](https://github.com/Gauravchaudhary76)

**Practise Like It's Real. Perform With Confidence.**

INTERVIEWIQ is a full-stack AI-powered real-time interview preparation and simulation platform built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Prisma, and PostgreSQL (with zero-setup embedded PGlite support).

---

## Live Access

| Platform | Link | Notes |
| :--- | :--- | :--- |
| **Web App (Production)** | [interviewiq-nine-nu.vercel.app](https://interviewiq-nine-nu.vercel.app) | Deployed on Vercel |
| **Repository** | [github.com/Gauravchaudhary76/interviewiq](https://github.com/Gauravchaudhary76/interviewiq) | Source, Prisma schema, docs, and tests |

---

## Core Modules & Features

- **Dashboard (`/dashboard`)**: Live readiness score, technical/communication/DSA analytics, weekly activity & skill progression charts, weakest areas, and quick-resume controls.
- **Resume Analysis Engine (`/resume`)**: PDF & DOCX upload (`unpdf`, `mammoth`) with magic-byte validation, text extraction, structured AI parsing, weak/vague claim detection, project-specific question generation, JD & target company matching, and editable extracted fields.
- **AI Interviewer Engine (`/interviews`, `/interviews/[id]`)**: Stateful 9-stage interview state machine (`WELCOME` -> `CONCLUSION`), 3 personalities (`FRIENDLY`, `PROFESSIONAL`, `STRICT`), SSE streaming responses, interactive voice (Web Audio VAD, STT, TTS, barge-in interruption, real-time subtitles), and System Design interactive whiteboard.
- **DSA Arena (`/dsa`, `/dsa/[slug]`)**: 18 DSA topics across Easy/Medium/Hard, Monaco Editor (`@monaco-editor/react` supporting Python, JavaScript, Java, C++), isolated code execution sandbox with timeouts & memory caps, and Socratic AI coding interviewer.
- **Camera & Replay (`/replay/[id]`)**: Consent-first MediaPipe (`@mediapipe/tasks-vision`) observable framing/head-orientation/posture analysis (no emotion/dishonesty claims), optional WebM recording & HTTP Range replay with clickable timeline markers.
- **Performance Reports, History & Learning Centre (`/reports`, `/history`, `/learning`)**: Evidence-backed evaluation reports, 6-day personalized improvement roadmaps, side-by-side session comparison, and separate Learning Mode AI coach.

---

## Tech Stack

- **Framework:** Next.js 16.5 (App Router), React 19, TypeScript
- **Styling & Charts:** Tailwind CSS v4, Framer Motion, Lucide React, Recharts
- **AI & Voice:** Vercel AI SDK (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`), Web Speech API / ElevenLabs / OpenAI TTS & STT
- **Editor & Vision:** Monaco Editor (`@monaco-editor/react`), MediaPipe Tasks Vision (`@mediapipe/tasks-vision`), `unpdf`, `mammoth`
- **Database & Auth:** Prisma 7 (`@prisma/client`), embedded PostgreSQL via `@electric-sql/pglite` or external PostgreSQL (`pg`), `bcryptjs`, `jose`, Zod
- **Testing & Linting:** Vitest, ESLint

---

## Project Architecture

```text
├── prisma/              # Prisma schema, init.sql, and local PGlite data directory
├── docs/                # Architecture and design documentation
├── tests/               # Vitest unit and integration test suites
└── src/
    ├── app/             # Next.js App Router pages and API endpoints
    ├── components/      # Interviewer UI, Monaco DSA arena, whiteboard, charts
    ├── lib/             # Prisma/PGlite client, AI state machine, sandbox, auth
    └── types/           # Shared TypeScript domain and API types
```

---

## Getting Started

### 1. Clone & Install
```bash
git clone https://github.com/Gauravchaudhary76/interviewiq.git
cd interviewiq
npm install
npx prisma generate
```

### 2. Configure Environment & Run Locally
```bash
cp .env.example .env
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. By default, `DATABASE_URL="pglite://./prisma/pgdata"` runs embedded PostgreSQL and applies `prisma/init.sql` automatically.

> **External / Docker PostgreSQL:** Start `docker compose up -d`, set `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/interviewiq?schema=public"`, and run `npx prisma db push`.

### Scripts

- `npm run dev` — Start local Next.js development server
- `npm test` — Run Vitest test suite
- `npx tsc --noEmit` — Run TypeScript type check
- `npm run lint` — Run ESLint
- `npm run build` — Generate Prisma client and build production bundle
- `npm run start` — Serve production build locally

---

## Environment Variables

| Variable | Default / Options | Notes |
| :--- | :--- | :--- |
| `DATABASE_URL` | `pglite://./prisma/pgdata` | Embedded PGlite by default, or external PostgreSQL connection string |
| `AUTH_SECRET` | — | JWT & API key encryption secret (`>= 32` chars in production) |
| `AI_PROVIDER` / `AI_MODEL` | `gemini` / `gemini-3.5-flash-lite` | Primary LLM provider (`gemini`, `openai`, `anthropic`, `openai-compatible`) |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | `""` | Server-side AI keys (or configure per-user encrypted in **Settings → API Configuration**) |
| `OPENAI_BASE_URL` / `OPENAI_COMPATIBLE_MODEL` | `""` | Optional Groq, OpenRouter, or Ollama endpoint |
| `TTS_PROVIDER` / `STT_PROVIDER` | `browser` | Voice synthesis & transcription (`browser`, `openai`, `elevenlabs` / `gemini`) |
| `CODE_EXECUTION_PROVIDER` | `worker` | DSA sandbox backend (`worker`, `piston`, or `judge0`) |
| `STORAGE_ROOT` | `./storage` | Local root for uploaded resumes and optional interview recordings |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | `""` | Optional read-only GitHub OAuth app credentials |

---

## License

MIT © [Gaurav Chaudhary](https://github.com/Gauravchaudhary76)