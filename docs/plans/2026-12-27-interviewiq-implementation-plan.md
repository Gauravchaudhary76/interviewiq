# INTERVIEWIQ — Implementation Plan

**Goal:** Build a complete, production-oriented AI-powered interview preparation and simulation platform ("INTERVIEWIQ — Practise Like It's Real. Perform With Confidence.") with Next.js, TypeScript, Tailwind CSS, Prisma/PostgreSQL, multi-provider streaming AI, voice & camera analysis, isolated DSA code execution, and evidence-based reporting.

**Location:** `C:\Users\gaura\.gemini\antigravity\scratch\interviewiq`

## Architecture Overview
- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion, Lucide React, Recharts, Monaco Editor, `@mediapipe/tasks-vision`.
- **Backend & Persistence:** Next.js API Route Handlers, Prisma ORM with PostgreSQL schema (supporting standard `DATABASE_URL` PostgreSQL + local PGlite fallback for zero-dependency local startup + `docker-compose.yml`).
- **Auth & Security:** `bcryptjs` + `jose` JWT HTTP-only session cookies, AES-256-GCM server-side encryption for user-configured API keys, sliding-window rate limiter, strict file upload validation, authenticated streaming endpoints for recordings.
- **AI Layer (`src/lib/ai/`):** Unified provider abstraction supporting Google Gemini, OpenAI, Anthropic, and OpenAI-compatible endpoints (Ollama/Groq/OpenRouter) using Vercel AI SDK (`ai`, `@ai-sdk/*`), never exposing keys to client, never faking responses.
- **Interviewer Engine (`src/lib/interviewer/`):** 9-stage state machine (`WELCOME` -> `CONCLUSION`) adapted by mode (`HR`, `TECHNICAL`, `RESUME`, `PROJECT_DEEP_DIVE`, `DSA`, `SYSTEM_DESIGN`, `CUSTOM`), 3 personalities (`FRIENDLY`, `PROFESSIONAL`, `STRICT`), strict separation of Interviewer and Evaluator.
- **Voice & Vision:** Web Audio API `AnalyserNode` VAD + Web Speech API STT/TTS + `/api/voice/transcribe` & `/api/voice/tts` server endpoints + barge-in interruption + explicit consent modal + MediaPipe `FaceLandmarker` observable telemetry + optional WebM recording & synchronized replay.
- **DSA Arena & Isolated Execution:** 24 seeded problems covering all 18 DSA topics in Easy/Medium/Hard across Java, Python, C++, JavaScript; isolated sandbox runner (Piston/Judge0 remote or isolated subprocess worker with stripped env, temp dir, timeouts, and memory limits).

## Phase Breakdown
1. **Foundation & Design System:** Next.js TypeScript app, Tailwind v4 dark/light design tokens, landing page (10 sections), collapsible app shell, database schema + seed + auth.
2. **API Configuration & AI Abstraction:** Encrypted server-side API key management, `/api/config/status`, streaming AI provider factory, Zod structured generation.
3. **Resume Intelligence:** PDF (`pdf-parse`) & DOCX (`mammoth`) upload & parser, editable extracted entities, weak-claim detector, targeted question generator, Job Description & target company matching.
4. **AI Interviewer Engine & Voice:** Stateful 9-stage interview orchestrator, SSE streaming responses, realistic interview room UI, VAD + STT + TTS + barge-in + System Design interactive whiteboard canvas.
5. **DSA Arena & Isolated Sandbox:** Multi-panel IDE with Monaco Editor, 18-topic problem library, isolated code runner, test case evaluation, Socratic AI coding interviewer, hint tracking.
6. **Camera, Telemetry & Replay:** Consent workflow, MediaPipe observable posture/gaze signals, speech filler/WPM/pause analyzer, optional MediaRecorder upload, synchronized Replay timeline.
7. **Reports, History, Dashboard & Learning Centre:** Evidence-based performance reports with Recharts visualizations, 6-day personalized improvement roadmap, interview comparison, Learning Centre with saved/weak-topic practice & learning mode, Dashboard using real DB data.
8. **Verification & Polish:** Unit/integration tests with Vitest, TypeScript & Next.js production build verification, end-to-end smoke checks.
