# INTERVIEWIQ

**Practise Like It's Real. Perform With Confidence.**

INTERVIEWIQ is an AI-powered real-time interview preparation & simulation platform built with Next.js, TypeScript, Tailwind CSS, Prisma, and PostgreSQL.

## Core Modules

1. **Dashboard (`/dashboard`)** — Live readiness score, technical/communication/DSA analytics, weekly activity & skill progression charts, weakest areas, and quick-resume controls.
2. **Resume Analysis Engine (`/resume`)** — PDF & DOCX upload with magic-byte validation, text extraction, structured AI parsing, weak/vague claim detection, project-specific question generation, JD & target company matching, and editable extracted fields.
3. **AI Interviewer Engine (`/interviews`, `/interviews/[id]`)** — Stateful 9-stage interview state machine (`WELCOME` -> `CONCLUSION`), 3 personalities (`FRIENDLY`, `PROFESSIONAL`, `STRICT`), SSE streaming responses, interactive voice (Web Audio VAD, STT, TTS, barge-in interruption, real-time subtitles), and System Design interactive whiteboard.
4. **DSA Arena (`/dsa`, `/dsa/[slug]`)** — 18 DSA topics across Easy/Medium/Hard, Monaco Editor (Python, JavaScript, Java, C++), isolated code execution sandbox with timeouts & memory caps, and Socratic AI coding interviewer.
5. **Camera & Replay (`/replay/[id]`)** — Consent-first MediaPipe observable framing/head-orientation/posture analysis (no emotion/dishonesty claims), optional WebM recording & HTTP Range replay with clickable timeline markers.
6. **Performance Reports, History & Learning Centre (`/reports`, `/history`, `/learning`)** — Evidence-backed evaluation reports, 6-day personalized improvement roadmaps, side-by-side session comparison, and separate Learning Mode AI coach.

## Setup & Environment

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Database:
   - **Zero-setup local PostgreSQL (default):** `DATABASE_URL="pglite://./prisma/pgdata"` runs embedded PostgreSQL via `@electric-sql/pglite` and applies `prisma/init.sql` automatically.
   - **External / Docker PostgreSQL:** Start `docker compose up -d`, set `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/interviewiq?schema=public"`, and run `npx prisma db push`.
3. AI Keys (optional in `.env` or configured per-user encrypted in **Settings → API Configuration**):
   - `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `OPENAI_BASE_URL`
4. Run locally:
   ```bash
   npm install
   npx prisma generate
   npm run dev
   ```
5. Verify tests & production build:
   ```bash
   npx tsc --noEmit
   npm test
   npm run build
   ```
