# 🌸 Ease & Bloom

> **A safe, mindful, women-only sanctuary web application dedicated to women's mental health, physical wellness, and peer support.**

Ease & Bloom is transitioning its vibrant community of ~170 women from WhatsApp into a dedicated, privacy-focused Progressive Web Application (PWA). Built with an **X (Twitter)-style discussion-first experience**, the platform eliminates group chat notification fatigue while providing deep, empathetic tools for authentic expression, crowdsourced health context, and compassionate crisis care.

---

## 🌟 Core Pillars & Key Features

### 1. 🛡️ Gentle Onboarding & Soft-Gate Verification
* **Playful "This-or-That" Quiz:** A lightweight, culturally intuitive 3-question filter during registration that confirms female community members without demanding invasive government IDs or KYC.
* **Low-Friction Access:** High security with low psychological barrier to entry.

### 2. 💬 Discussion-First Feed (X-Style, Calm Tone)
* **Topic Taxonomy:** Six neatly categorized topic pills (`#MentalHealth`, `#PhysicalHealth`, `#SelfCare`, `#Motherhood`, `#AskTheCommunity`, `#GriefAndLoss`).
* **Multi-Format Sharing:** Rich text discussions, photo sharing, interactive polls with atomic vote counts, and community Q&A cards.
* **No Endless Reels or Stories Pressure:** Focuses on thoughtful written discussions, questions, and mutual encouragement.

### 3. 🎭 Vulnerability & Safety Controls
* **Anonymous Posting Mode (🎭):** Members can toggle anonymous mode per post to discuss sensitive physical or mental health topics. The author's identity is completely stripped from API payloads.
* **Content Warning (CW) Blur Gates (⚠️):** Sensitive themes (grief, pregnancy loss, medical trauma) are softly blurred behind an interactive "Click to Reveal" overlay.

### 4. 🤗 Empathy-Driven Interactions
* **Supportive Reactions:** Traditional likes plus a custom **"🤗 Send Hugs / Support"** reaction counter.
* **Threaded Discussions:** Nested, supportive replies highlighting helpful community wisdom.

### 5. 🔍 Community Notes (X-Style Crowdsourced Fact-Checking)
* **Combating Health Misinformation:** Members can propose contextual notes citing verified medical/scientific sources (WHO, NHS, PubMed, Mayo Clinic).
* **Peer Rating System:** Members rate note helpfulness (*Helpful / Somewhat / Not Helpful*); notes reaching $\ge 70\%$ consensus are automatically pinned beneath contested health discussions.

### 6. 🔒 Private Messaging with Mutual-Follow Safety
* **1-on-1 Direct Messages:** Private, real-time messaging between members via WebSockets.
* **Mutual-Follow Shield:** Members can restrict incoming messages so only mutual follows can initiate a conversation.

### 7. 🚨 Compassionate 4-Tier Moderation & Crisis Escalation
Rather than blunt keyword blocklists that mistakenly ban female medical terms (*endometriosis*, *PCOS*, *vulva*, *miscarriage*), Ease & Bloom uses a **Hybrid 2-Stage Contextual Classifier**:
* **Stage 1 (Clinical Allowlist):** Fast-path in-memory bypass ($<5\text{ms}$) for female health conditions.
* **Stage 2 (Intent & Perspective Classifier):** Distinguishes 1st-person distress disclosures from 2nd/3rd-person hostility.
* **Tier 3 (Crisis Care Protocol):** **Never auto-deleted or slapped with public bot disclaimers.** Public posts remain visible to prevent isolating vulnerable members; a private alert is dispatched to the founder (Ndidi) with a 45-minute SLA countdown and a 1-tap supportive check-in DM in a warm "bestie" tone.
* **Crisis Log Encryption:** Field-level AES-256 encryption, strict RBAC, and automated 60-day redaction/pruning.

### 8. 🌿 Anti-Fatigue "Gentle" Notification Engine
* **Default Quiet Hours:** Non-urgent notifications silenced between 10:00 PM and 8:00 AM.
* **Smart Batching:** Pings grouped periodically (e.g., *"Amina and 3 others sent hugs today"*).
* **Weekly Email Digest:** A calming Sunday evening recap of uplifting community moments.

---

## 🏛️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                 Client Layer (Mobile & PWA)                 │
│         Next.js 14+ (App Router) • Tailwind CSS             │
│         Zustand Store • Standalone Node.js Build            │
└──────────────────────────────▲──────────────────────────────┘
                               │ HTTPS / WSS
┌──────────────────────────────▼──────────────────────────────┐
│                  Nginx Reverse Proxy & TLS                  │
│       Let's Encrypt SSL • HTTP/2 • WebSocket Upgrade        │
└──────────────┬───────────────────────────────┬──────────────┘
               │                               │
┌──────────────▼──────────────┐ ┌──────────────▼──────────────┐
│       Next.js Frontend      │ │        NestJS 10 API        │
│       Port 3000 (Internal)  │ │     Port 4000 (Internal)    │
└─────────────────────────────┘ └──────────────┬──────────────┘
                                               │
                                ┌──────────────▼──────────────┐
                                │     Managed Data Layer      │
                                │   Supabase PostgreSQL DB    │
                                │   Prisma ORM (Dual URL)     │
                                │   Redis 7 Alpine (Queues)   │
                                └─────────────────────────────┘
```

---

## 🗺️ Roadmap & Current Status

- [x] **Discovery & Community Alignment**
- [x] **Database Schema & Entity Relationship Design** (14 relational models in Prisma)
- [x] **Phase 1: Monorepo Architecture & Scaffolding** (Next.js 14 PWA + NestJS 10)
- [x] **Phase 2: Auth, Soft-Gate Verification Quiz & Profile Setup**
- [x] **Phase 3: Topic Feeds, X-Style Content & Crisis Safety Net**
- [x] **Phase 4: 2-Stage Moderation Pipeline & Tier 3 Crisis Alerts**
- [x] **Infrastructure: Docker Compose, Nginx SSL, CI/CD, Protected Client `/admin` Route**
- [ ] **Phase 5: Community Notes Fact-Checking System (X-Style)**
- [ ] **Phase 6: Realtime 1-on-1 DMs with Mutual-Follow Gate**
- [ ] **Phase 7: Gentle Notification Engine & Anti-Fatigue Queuing**
- [ ] **Phase 8: WhatsApp Community Migration Flow & Final Polish**

---

## 🚀 Local Development Setup

### Prerequisites
* **Node.js**: v20.x or higher
* **npm**: v10.x or higher

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Therook-sudo/EASE_AND_BLOOM.git
cd EASE_AND_BLOOM
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `apps/api/.env` and `.env`:
```bash
cp .env.example apps/api/.env
```
Update your database credentials, `JWT_SECRET`, and `CRISIS_ENCRYPTION_KEY`.

### 3. Generate Prisma Client & Migrate
```bash
npm run prisma:generate
```

### 4. Run Both Applications
```bash
# Terminal 1: NestJS API (Runs on http://localhost:4000)
npm run dev:api

# Terminal 2: Next.js PWA (Runs on http://localhost:3000)
npm run dev:web
```

---

## 🌐 Production Server & Docker Deployment (AWS EC2)

* **Server IP**: `18.134.154.172`
* **Domain**: `easeandbloom.org` / `www.easeandbloom.org`
* **OS**: Ubuntu 24.04 LTS

### 1. Connecting to the Server
```bash
ssh -i "Ease&bloom.pem" ubuntu@18.134.154.172
```

### 2. Setting Up Docker & Swap Space
Run the automated initialization script:
```bash
cd /home/ubuntu/EASE_AND_BLOOM
sudo bash scripts/ec2-setup.sh
```

> **Important**: If you see `permission denied while trying to connect to the docker API at unix:///var/run/docker.sock`, apply your user's docker group membership without logging out:
> ```bash
> sudo usermod -aG docker $USER
> newgrp docker
> ```
> *(Or prepend commands with `sudo`)*

### 3. Obtaining Free SSL (Let's Encrypt)
Once domain DNS has propagated to `18.134.154.172`:
```bash
sudo certbot certonly --standalone -d easeandbloom.org -d www.easeandbloom.org
```

### 4. Starting Production Containers
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### 5. Running Database Migrations
```bash
docker compose -f docker-compose.prod.yml exec -T api npx prisma migrate deploy
```

---

## 🔑 CI/CD Pipeline (GitHub Actions)

Continuous Integration and Deployment is configured in `.github/workflows/`:
1. **`ci.yml`**: Automatically type-checks, lints, and builds both Next.js and NestJS on pull requests and pushes.
2. **`deploy.yml`**: Automatically connects via SSH to the EC2 server on pushes to `main`, pulls the latest code, builds Docker images, runs database migrations, and restarts services with zero downtime.

### Required GitHub Repository Secrets
Under **Settings** $\rightarrow$ **Secrets and variables** $\rightarrow$ **Actions**:
* `EC2_HOST`: `18.134.154.172`
* `EC2_USER`: `ubuntu`
* `EC2_SSH_KEY`: The full contents of `Ease&bloom.pem`.

---

## 🛡️ Protected Client Admin Dashboard (`/admin`)

A dedicated administrative workspace is accessible at `https://easeandbloom.org/admin`:
* **Role-Gated**: Restricted to `SUPER_ADMIN`, `CRISIS_LEAD`, and `ADMIN` roles. Non-admin users are blocked by a secure access shield.
* **Tier 3 Crisis Care Hub**: Displays active crisis incidents, AES-256 decrypted distress snippets, a 45-minute SLA timer, and a 1-tap warm check-in DM composer.
* **Content Triage Queue**: Rapid review of flagged harassment, unverified health claims, and content warning tags.
* **Soft-Gate Verification Audit**: Directory of members verified via the 3-question onboarding filter.
* **2-Stage Classifier Simulator**: Live testing sandbox to evaluate text against clinical allowlists and intent models.

---

## 🎨 Design System Alignment

Styled to match the **Mindful Wellness Design System** (`Mindful Sanctuary`):
* **Colors**: Canvas Cream (`#FAF7F5`), Pure White (`#FFFFFF`), Warm Terracotta (`#C86D51`), Muted Wine (`#804646`), Calm Sage (`#8BA888`), Neutral Stone (`#292524`).
* **Typography**: Editorial Serif `Literata` (headlines, prompts, brand markers) + Utilitarian Sans `Inter` (body, feeds, buttons).
