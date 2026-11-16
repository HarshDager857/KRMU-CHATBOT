# KRMU Campus Platform

AI admissions, career-fit assessment, student portal demo, and invite-only campus community for **K.R. Mangalam University (KRMU)**, Sohna Road, Gurugram, Haryana.

---

## Architecture

```mermaid
flowchart LR
  User["Browser (React 19 + Vite + Tailwind)"] -->|"REST / SSE (/api/*)"| Express["Express Server (server.ts)"]
  User <-->|"Auth & Realtime Docs"| Firestore["Firebase Auth & Cloud Firestore"]
  User <-->|"WebRTC Voice SDK"| Bolna["Bolna Voice AI"]

  Express -->|"Grounded Q&A & Narrative (@google/genai)"| Gemini["Google Gemini API"]
  Express -->|"Web Call Mint & Outbound Calls"| Bolna
  Express -->|"Escalation Log Webhook"| Sheet["Google Sheet (Apps Script)"]
  Express -->|"Admin Token Verify & Server Records"| Firestore
```

### Component Flow (ASCII)

```text
+-----------------------------------------------------------------------+
|  React SPA (Vite + TypeScript + Tailwind CSS)                         |
|  - Platform Hub & Guided Tour   - Admission Helpdesk (Kavya EN/HI)    |
|  - Career-Fit Assessment        - Student Dashboard (Demo Mode)       |
|  - Campus Community (Pilot)     - Staff / Admin Dashboard & Script    |
+-------------------+---------------------------------+-----------------+
                    | HTTP / SSE (/api/*)             | Firebase Web SDK
                    v                                 v
+---------------------------------------+   +---------------------------+
|  Express Backend (server.ts)          |   |  Cloud Firestore & Auth   |
|  - /api/chat (grounded PDF/KB RAG)    |   |  - User roles (RBAC)      |
|  - /api/assessment/score & /narrative |   |  - Student links & Demo   |
|  - /api/student/* (OTP + verification)|   |  - Assessment reports     |
|  - /api/bolna/* (session & outbound)  |   |  - Community & Tickets    |
|  - /api/escalate & /api/escalations   |   |  - Escalations & Audits   |
+------+--------------------+-----------+   +---------------------------+
       |                    |
       | @google/genai      | HTTPS POST Webhook
       v                    v
+--------------+   +---------------------------+
| Gemini API   |   | Google Sheet Webhook      |
| & Bolna REST |   | (Admissions callback log) |
+--------------+   +---------------------------+
```

---

## Setup Steps

### 1. Prerequisites
- Node.js 20+ and npm
- A Firebase project configured in `firebase-applet-config.json` (Firestore + Google Sign-In enabled, rules in `firestore.rules`)
- Google Gemini API key

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a local `.env` file in the repository root based on `.env.example`. Set the required variable names (do not commit values to source control):

- `GEMINI_API_KEY` — Server-side API key for `@google/genai` chat and career-fit narrative generation
- `BOLNA_AGENT_ID` — Bolna agent identifier for voice sessions
- `BOLNA_API_KEY` — Server-side Bolna API key for web-call token minting and outbound callback requests
- `BOLNA_FROM_NUMBER` — Outbound caller ID used by Bolna callback requests
- `STUDENT_AUTH_SECRET` — HMAC secret used by `server.ts` to sign student OTP/roll-link verification tokens
- `STAFF_PIN` — Optional legacy PIN fallback if enabled for staff verification
- `VITE_GOOGLE_MAPS_API_KEY` — Client-side Maps embed key for campus directions
- `GOOGLE_MAPS_API_KEY` — Server-side Maps fallback key (if not using the `VITE_` prefix)
- `PORT` — HTTP server port (defaults to `3000`)
- `DISABLE_HMR` — Set to control Vite HMR in embedded preview environments

### 4. Run Locally
```bash
npm run dev
```
The Express + Vite middleware server listens on `http://localhost:3000`.

### 5. Build & Run Production
```bash
npm run lint
npm run build
npm start
```

---

## Feature Status

| Module / Capability | Status | Notes |
| --- | --- | --- |
| **Admission Helpdesk (Kavya)** | **Live** | Handbook-grounded English & Hindi/Hinglish chat, Fee Cards, Eligibility Checker, Course Matchmaker, Programme Explorer, New Student onboarding toolkit, and automatic escalation |
| **Staff & Admin Portal** | **Live** | Google Sign-In + Firestore RBAC, live analytics, knowledge gap tracker, escalation workflow, CSV roster upload, and admin-only Demo Script mode |
| **Escalations & Google Sheet Sync** | **Live** | Automatic handoff on `[[ESCALATE]]` triggers persisted in Firestore and forwarded to the admissions Google Sheet webhook |
| **Voice Support (Bolna Web Call & Callback)** | **Live** | Browser WebRTC voice session and outbound callback initiation when Bolna credentials are configured |
| **Career-Fit Assessment** | **Beta** | Timed aptitude, situational judgement, interests, server-side scoring, optional AI narrative, saved progress, and revocable parent share links (guidance only) |
| **Campus Community** | **Beta** | Pilot, invite-only 18+ verified student feed, groups, privacy-by-default profiles, faculty achievement verification, and moderation controls |
| **Student Dashboard & Portal Login** | **Demo** | Roll-number + OTP login flow with pre-seeded demo student accounts (`DEMO-001`, `DEMO-002`, `DEMO-003`), attendance/timetable/results/fees views, and service tickets |
| **Bilingual Navigation & Guided Tour** | **Live** | `EN / हिं` switch for platform navigation, module names, consent gates, disclaimers, and a 5-step first-visit tour |
