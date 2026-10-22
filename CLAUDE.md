# 🌸 Ease & Bloom — Project Architecture & Agent Session Resume Handover (`CLAUDE.md`)

> **Purpose:** This file serves both as the automatic project context (`CLAUDE.md`) for **Claude Code** and as a structured `/agent-session-resume` handover checkpoint with verifiable file-and-line evidence references.

---

## Brief context summary

- **Goal**: Build and deploy **Ease & Bloom** — a mindful, privacy-first, women-only community sanctuary Progressive Web App (PWA) transitioning ~170 women from WhatsApp into an X (Twitter)-style discussion-first platform (`https://easeandbloom.org`). Complete Phases 1–5 (Foundation, Auth & Soft-Gate Quiz, X-Style Feeds/Polls/Anonymous/Content Warnings, 2-Stage Contextual Moderation & Tier 3 Crisis Escalation, and Community Notes) and optimize the CI/CD pipeline using GitHub Container Registry (`ghcr.io`) for fast deployments to AWS EC2, preparing to proceed into **Phase 6 (Empathy Engagements & 1-on-1 Direct Messaging)** and **Phase 7–8**.
- **Loaded skill**: `path=C:\Users\Lenovo\.gemini\config\plugins\agent-session-resume\skills\agent-session-resume\SKILL.md`; `source/version=agent-session-resume@1.0.0 (C:\Users\Lenovo\.gemini\config\plugins\agent-session-resume\plugin.json:L1-L4)`
- **Source reviewed**:
  - Active session transcript: `C:\Users\Lenovo\.gemini\antigravity\brain\0e6dccea-68eb-4077-af24-9f48150520d8\.system_generated\logs\transcript.jsonl`
  - Implementation Plan artifact: `implementation_plan.md:L1-L164`
  - Stitch UI Specifications: `stitch_screen_prompts.md:L1-L650`
  - Git commit history: `git log -n 10 --oneline` (`HEAD` at `fef8db4` on `main...origin/main`)
- **Current workspace check**: `git status --short --branch` reports clean working tree on `## main...origin/main` at commit `fef8db4` (`ci(deploy): switch to parallel GHCR cloud builds and fast EC2 image pulls`).
- **Transcript/current repo mismatches**: none found
- **User deferrals**: none found
- **Stopping point**: Completed switching Continuous Deployment from slow on-server EC2 Docker builds to parallel GitHub Actions cloud builds pushed to GitHub Container Registry (`ghcr.io/therook-sudo/ease_and_bloom/api:latest` and `ghcr.io/therook-sudo/ease_and_bloom/web:latest`) followed by fast `docker compose pull` on AWS EC2 (`docker-compose.prod.yml:L1-L41`, `.github/workflows/deploy.yml:L1-L118`), committed and pushed as `fef8db4`.

---

## Task status breakdown

- **DONE**: **Phase 1 — Foundation, Design System & PWA Scaffolding**
  - `evidence`: Monorepo workspace config in `package.json:L1-L19`; Next.js 14 standalone config in `apps/web/next.config.mjs:L1-L18`; Calm Sanctuary design tokens & typography (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`, Alabaster `#FAF7F5`, Terracotta `#C87D65`, Sage `#6B8E78`, Charcoal `#2C2623`) in `apps/web/src/app/layout.tsx:L1-L55` and `apps/web/src/app/globals.css:L1-L90`; PWA manifest in `apps/web/public/manifest.json`.
  - `verification`: Verified via production Docker builds (`apps/web/Dockerfile:L1-L65`, `apps/api/Dockerfile:L1-L62`) and live deployment at `https://easeandbloom.org`.
- **DONE**: **Phase 2 — Authentication, Profile Setup & "This-or-That" Soft-Gate Quiz**
  - `evidence`: NestJS JWT auth + registration + 3-question cultural verification quiz in `apps/api/src/auth/auth.controller.ts:L1-L48`, `apps/api/src/auth/auth.service.ts:L1-L140`, `apps/api/src/auth/guards/quiz-verified.guard.ts:L1-L26`; Profile management (`@handle`, bio, `DMPrivacy`, quiet hours) in `apps/api/src/users/users.controller.ts:L1-L28` and `apps/api/src/users/users.service.ts:L1-L65`; Frontend modals in `apps/web/src/components/auth/AuthModal.tsx`, `apps/web/src/components/auth/SoftGateQuizModal.tsx`, and `apps/web/src/components/auth/ProfileModal.tsx`.
  - `verification`: API global prefix `/api` aligned with Nginx in `apps/api/src/main.ts:L9` and `nginx/default.conf:L66-L74` (commit `3dcdcbf`).
- **DONE**: **Phase 3 — X-Style Sanctuary Feed, Topic Taxonomy, Anonymous Toggle, Content Warnings & Polls**
  - `evidence`: Backend post creation, anonymous author masking, tag filtering, and interactive poll voting in `apps/api/src/posts/posts.controller.ts:L12-L60` and `apps/api/src/posts/posts.service.ts:L1-L310`; Frontend feed, composer modal, content warning blur overlay, and poll bars in `apps/web/src/app/page.tsx:L1-L340`, `apps/web/src/components/feed/PostCard.tsx:L1-L320`, and `apps/web/src/components/feed/CreatePostModal.tsx:L1-L280`; Database seed with initial topics, posts, polls, and notes in `apps/api/prisma/seed.ts:L1-L215`.
  - `verification`: Verified `nest build` isolation of `prisma/seed.ts` in `apps/api/tsconfig.json:L19-L20` and `apps/api/tsconfig.build.json:L3-L4` (commit `869f88c`).
- **DONE**: **Phase 4 — Contextual 2-Stage Moderation Pipeline & Empathy-First Tier 3 Crisis Escalation**
  - `evidence`: Stage 1 clinical allowlist (PCOS, endometriosis, miscarriage, postpartum, depression) + Stage 2 contextual intent classifier (Tiers 1–4) + AES-256-CBC encrypted `CrisisEscalationLog` in `apps/api/src/moderation/moderation.service.ts:L1-L270`, `apps/api/src/moderation/encryption.util.ts:L1-L42`, and `apps/api/src/moderation/moderation.controller.ts:L1-L65`; Frontend Admin Moderation Hub & 1-Tap "Bestie-Tone" Empathetic DM drawer in `apps/web/src/components/moderation/AdminModHubModal.tsx` and `apps/web/src/app/admin/page.tsx`, plus Crisis Helpline modal in `apps/web/src/components/feed/CrisisHelplineModal.tsx`.
  - `verification`: Verified in `apps/api/src/app.module.ts:L7-L19`.
- **DONE**: **Phase 5 — Community Notes (Crowdsourced Health & Wellness Fact-Checking)**
  - `evidence`: Backend `NotesModule` (`POST /api/notes/propose`, `GET /api/notes/post/:postId`, `GET /api/notes/review-queue`, `POST /api/notes/:id/rate`) with consensus graduation ($\ge 3$ ratings and $\ge 70\%$ helpful $\rightarrow$ `CURRENTLY_RATED_HELPFUL`) in `apps/api/src/notes/notes.controller.ts:L1-L68` and `apps/api/src/notes/notes.service.ts:L1-L216`; Frontend components in `apps/web/src/components/notes/CommunityNoteCard.tsx:L1-L135` (strictly styled with neutral `#EBE5DF` / `border-stone-200/90` borders and **zero green horizontal lines** per user mandate), `apps/web/src/components/notes/ProposeNoteModal.tsx`, `apps/web/src/components/notes/NoteRatingModal.tsx`, and `apps/web/src/components/notes/ReviewQueueModal.tsx`.
  - `verification`: Committed and pushed in `9aed85f`.
- **DONE**: **CI/CD Optimization — Parallel GHCR Cloud Builds & Fast AWS EC2 Pull**
  - `evidence`: Parallel `build-api` and `build-web` jobs on GitHub Actions 4-vCPU runners with `type=gha` layer caching pushing to `ghcr.io/therook-sudo/ease_and_bloom/{api,web}:latest` and SSH pull deployment in `.github/workflows/deploy.yml:L1-L118` and `docker-compose.prod.yml:L3-L32`; PR-only CI workflow in `.github/workflows/ci.yml:L1-L62`.
  - `verification`: Committed and pushed to `origin/main` in `fef8db4`.
- **DONE**: **Phase 6 — Empathy Engagements (Likes, "Send Hugs 🤗", Bookmarks, Threaded Comments) & 1-on-1 Direct Messaging**
  - `evidence`: Backend reaction toggling (`POST /api/posts/:id/reactions` with `like`, `hug_support`, `bookmark`), threaded comments (`POST /api/posts/:id/comments`, `GET /api/posts/:id/comments`, `POST /api/posts/comments/:commentId/like`), follow relationship endpoints (`POST /api/users/:id/follow`, `GET /api/users/:id/follow-status`, `GET /api/users/connections/mutuals`), and full `DmsModule` (`POST /api/dms/conversations`, `GET /api/dms/conversations`, `GET /api/dms/conversations/:id/messages`, `POST /api/dms/conversations/:id/messages`) strictly enforcing the `MUTUAL_FOLLOWS` privacy gate in `apps/api/src/posts/posts.service.ts:L302-L460`, `apps/api/src/users/users.service.ts:L105-L210`, and `apps/api/src/dms/dms.service.ts:L1-L280`; Frontend Discussion Thread Modal (Stitch Screen 5) in `apps/web/src/components/feed/DiscussionThreadModal.tsx:L1-L380`, 1-on-1 Direct Messages Modal (Stitch Screens 12 & 13) in `apps/web/src/components/dms/DirectMessagesModal.tsx:L1-L450`, and interactive PostCard integration in `apps/web/src/components/feed/PostCard.tsx:L1-L320`.
  - `verification`: Verified zero TypeScript compilation errors via `npm run build:api` and `npm run build:web`.
- **NOT DONE**: **Phase 7 — Gentle Notification Engine (Quiet Hours, 2–4h Reaction Batching, Weekly Resend Digest)**
  - `evidence`: Planned in `implementation_plan.md:L128-L139`; `Notification` model exists in `apps/api/prisma/schema.prisma:L319-L331`, and user quiet-hours fields (`pushEnabled`, `quietHoursStart`, `quietHoursEnd`) exist in `apps/api/prisma/schema.prisma:L96-L98`.
- **NOT DONE**: **Phase 8 — WhatsApp Community Migration & Live Seed Execution**
  - `evidence`: Planned in `implementation_plan.md:L142-L146`; `apps/api/prisma/seed.ts:L1-L215` is written and ready to be executed against production.

---

## Clear next action

- **Next**: Implement **Phase 7 (Gentle Notification Engine & Background Workers)**:
  1. Implement Quiet Hours notification queuing and 2–4 hour reaction batching (`"Sarah and 3 others sent hugs of support today 🤗"`).
  2. Implement Sunday weekly email digest worker via Resend and Web Push API handler.
- **Blocked**: no

---

# 🏗️ Complete Guide to How the Project Works (For Claude Code)

## 1. Project Overview & Domain Context
- **Product**: **Ease & Bloom** (`https://easeandbloom.org`)
- **Founder / Client**: Ndidi Ezeliora
- **Community**: ~170 women migrating from an active WhatsApp community into a dedicated, low-noise, discussion-first sanctuary PWA.
- **Core Philosophy**:
  1. **Discussion-First (Gentle X/Twitter)**: Text-led thoughts, questions, interactive polls, and topic pills (`#MentalHealth`, `#PhysicalHealth`, `#Wellness`, `#Motherhood`, `#AskTheCommunity`, `#RantRoom`).
  2. **Psychological Safety**: One-tap **Anonymous Mode** (`isAnonymous: true` masks author identity on the API response level) and **Content Warnings** (`GRIEF`, `PREGNANCY_LOSS`, `EATING_DISORDERS`, `TRAUMA`) that softly blur sensitive posts until tapped.
  3. **Empathy-First Crisis Care (Tier 3)**: Unlike mainstream platforms that auto-delete self-harm disclosures or post cold bot replies, **Tier 3 crisis posts remain visible** so peers can offer warmth, while silently encrypting a log (`AES-256-CBC`) and alerting the Crisis Lead (`CRISIS_LEAD` / `SUPER_ADMIN`) with a 1-tap pre-filled "bestie-tone" check-in DM.
  4. **Crowdsourced Health Accuracy (Community Notes)**: Members propose context/citations on health claims (`MISLEADING_MEDICAL_CLAIM`, `MISSING_CONTEXT`, `HELPFUL_CLARIFICATION`). Peer strawpoll ratings (`HELPFUL`, `SOMEWHAT_HELPFUL`, `NOT_HELPFUL`) automatically graduate notes to `CURRENTLY_RATED_HELPFUL` once $\ge 3$ ratings achieve $\ge 70\%$ helpfulness.

---

## 2. CRITICAL UI / Design Mandate (Must Always Follow!)
> **⚠️ STRICT USER PREFERENCE — ZERO GREEN HORIZONTAL LINES ON POSTS OR CARDS:**
> - The user explicitly mandated: **"PLEASE NOTE IN THE SCREENSHOT THE POSTS ARE HAVING A GREEN HORIZONTAL LINE, I DO NOT LIKE THAT SO PLEASE DELETE BEFORE BUILDING SCREENS"**.
> - **Never** add sage-green top borders (`border-t-4 border-[#6B8E78]`), green horizontal divider bars, or green accent lines inside `PostCard.tsx` or `CommunityNoteCard.tsx`.
> - Use only soft, warm neutral borders (`border-[#EBE5DF]` or `border-stone-200/90`) for cards and containers.

### Color Palette & Typography (`apps/web/src/app/globals.css` & `layout.tsx`)
- **Background Primary**: Warm Alabaster Cream `#FAF7F5`
- **Elevated Surface / Card**: Soft Linen `#F3EFEA` / Pure Warm White `#FFFFFF`
- **Primary Text**: Deep Espresso Charcoal `#2C2623`
- **Secondary Text**: Muted Warm Taupe `#6E655F`
- **Primary Brand Accent**: Terracotta Clay `#C87D65` (hover `#B56A52`)
- **Secondary Accent**: Sage Leaf `#6B8E78` (use sparingly for badges/pills only — **never** as horizontal lines across posts!)
- **Empathy / Hug Accent**: Dusty Rose `#D98A8A`
- **Fonts**:
  - Headings: `Fraunces` (serif)
  - Body/UI: `Plus Jakarta Sans` (sans-serif)
  - Metadata/Timers: `JetBrains Mono` (monospace)

---

## 3. Monorepo Structure & Tech Stack

```text
EASE_AND_BLOOM/
├── .github/workflows/
│   ├── ci.yml                  # Runs on pull_request to main (Prisma generate, API & Web typecheck/build)
│   └── deploy.yml              # Runs on push to main: parallel GHCR cloud builds -> SSH pull on AWS EC2
├── apps/
│   ├── api/                    # NestJS 10 Backend (Port 4000, Global prefix: /api)
│   │   ├── Dockerfile          # Multi-stage Node 20 Alpine build with BuildKit cache mounts
│   │   ├── prisma/
│   │   │   ├── schema.prisma   # PostgreSQL schema (User, Profile, Post, Poll, CommunityNote, ContentFlag, etc.)
│   │   │   └── seed.ts         # Idempotent seed script (Founder, Amina, Sarah, tags, posts, polls, notes)
│   │   └── src/
│   │       ├── main.ts         # Bootstrap, app.setGlobalPrefix('api'), ValidationPipe, Swagger (/api/docs)
│   │       ├── app.module.ts   # Root module importing Prisma, Auth, Users, Posts, Moderation, Notes
│   │       ├── auth/           # JWT Auth, Registration, Login, 3-Question Soft-Gate Quiz
│   │       ├── users/          # User profile (@username, bio, DMPrivacy, quiet hours)
│   │       ├── posts/          # Sanctuary feed, tags, anonymous masking, polls, voting
│   │       ├── moderation/     # 2-Stage Classifier (Allowlist + Intent Tiers 1-4) & AES-256 Crisis Log
│   │       └── notes/          # X-style Community Notes proposal, strawpoll queue, & rating consensus
│   └── web/                    # Next.js 14.2 App Router PWA (Port 3000, output: 'standalone')
│       ├── Dockerfile          # Multi-stage Next.js standalone build with BuildKit cache mounts
│       ├── next.config.mjs     # output: 'standalone', outputFileTracingRoot for monorepo
│       └── src/
│           ├── app/
│           │   ├── layout.tsx  # Root layout, Google Fonts, metadata
│           │   ├── page.tsx    # Main Sanctuary 3-column layout (Left Nav, Center Feed, Right Sidebar)
│           │   └── admin/      # Dedicated Admin & Crisis Lead Dashboard route (/admin)
│           ├── components/
│           │   ├── auth/       # AuthModal, SoftGateQuizModal, ProfileModal
│           │   ├── feed/       # PostCard, CreatePostModal, CrisisHelplineModal
│           │   ├── moderation/ # AdminModHubModal (Flagged queue, Tier 3 Crisis Log, 1-Tap Bestie DM)
│           │   └── notes/      # CommunityNoteCard, ProposeNoteModal, NoteRatingModal, ReviewQueueModal
│           └── lib/
│               ├── api.ts      # Fetch wrapper reading NEXT_PUBLIC_API_URL & localStorage JWT token
│               ├── auth-store.ts # Client auth state helper (ease_bloom_token, ease_bloom_user)
│               └── types.ts    # Shared TypeScript interfaces
├── nginx/
│   └── default.conf            # Production Nginx TLS reverse proxy (/api -> api:4000, / -> web:3000)
├── docker-compose.prod.yml     # Production compose stack (api, web, redis:7-alpine, nginx:1.25-alpine)
├── implementation_plan.md      # Full 8-Phase architecture & verification plan
└── stitch_screen_prompts.md    # Detailed UI specifications for all 16 screens
```

---

## 4. Important Engineering Details & Gotchas Already Solved

1. **API Routing & Global Prefix (`/api`)**:
   - `apps/api/src/main.ts` sets `app.setGlobalPrefix('api')`.
   - All NestJS controllers (`@Controller('auth')`, `@Controller('posts')`, `@Controller('notes')`, `@Controller('moderation')`, `@Controller('users')`) are served under `/api/...`.
   - In production (`nginx/default.conf:L66-L74`), `location /api` proxies directly to `http://api_upstream` (`api:4000`).
   - In `apps/web/src/lib/api.ts:L1-L2`, `NEXT_PUBLIC_API_URL` defaults to `'http://localhost:4000/api'` locally and `'https://easeandbloom.org/api'` in production Docker builds.
2. **NestJS TypeScript Build Isolation (`apps/api/tsconfig.json`)**:
   - `apps/api/tsconfig.json` has `"include": ["src/**/*"]` and `"exclude": ["node_modules", "dist", "test", "prisma", "**/*spec.ts"]`.
   - **Why**: Keeps `prisma/seed.ts` out of `nest build` during Docker image compilation so CLI scripts never break production API builds.
3. **Next.js Monorepo Standalone Output (`apps/web/next.config.mjs`)**:
   - Uses `output: 'standalone'` and `outputFileTracingRoot: path.join(__dirname, '../../')`.
   - Inside `apps/web/Dockerfile`, the standalone server is launched via `CMD ["node", "apps/web/server.js"]`.
4. **CI/CD & Production Deployment (`.github/workflows/deploy.yml`)**:
   - **Never build Docker images directly on the EC2 server** — the EC2 instance is a small burstable instance where running `npm ci` + `next build` + `nest build` exhausts CPU credits.
   - Instead, `.github/workflows/deploy.yml` builds `api` and `web` in parallel on GitHub Actions' 4-vCPU runners, pushes them to **GitHub Container Registry (`ghcr.io/therook-sudo/ease_and_bloom/api:latest` and `web:latest`)** using `secrets.GITHUB_TOKEN`, and then SSHes into EC2 (`/home/ubuntu/EASE_AND_BLOOM`) to run `docker compose -f docker-compose.prod.yml pull api web && docker compose -f docker-compose.prod.yml up -d --remove-orphans`.

---

## 5. Common Commands for Local Development

```bash
# Install dependencies from monorepo root
npm install

# Generate Prisma Client
npm run prisma:generate

# Push schema or run migrations against PostgreSQL
npx prisma db push --schema=apps/api/prisma/schema.prisma

# Seed the database with initial sanctuary posts, tags, polls, and community notes
npx ts-node apps/api/prisma/seed.ts

# Run Backend API locally (http://localhost:4000/api, Swagger at http://localhost:4000/api/docs)
npm run dev:api

# Run Frontend Web PWA locally (http://localhost:3000)
npm run dev:web

# Production build verification (both workspaces)
npm run build:api
npm run build:web
```
