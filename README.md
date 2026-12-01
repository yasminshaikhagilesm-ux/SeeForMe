# SeeForMe — AI Visual Assistance Companion

> **"Your eyes, when you need them most."**

SeeForMe is a cross-platform (Android & iOS) voice-first, accessibility-first AI visual assistance application built with **React Native (Expo SDK)**, **TypeScript**, and **FastAPI**, designed to help blind and visually impaired individuals understand and interact with their surroundings independently.

---

## Project Structure

- [mobile/](file:///Users/akadubey1/Desktop/SeeForMe/mobile) — Expo SDK 58 + React Native + strict TypeScript + Expo Router mobile app.
- [backend/](file:///Users/akadubey1/Desktop/SeeForMe/backend) — FastAPI backend, SQLAlchemy ORM (10 normalized entities), Alembic migrations, Redis/in-memory cache & rate limiting, and provider-independent AI orchestrator.
- [docs/ARCHITECTURE.md](file:///Users/akadubey1/Desktop/SeeForMe/docs/ARCHITECTURE.md) — System architecture & key engineering decisions.
- [docs/API.md](file:///Users/akadubey1/Desktop/SeeForMe/docs/API.md) — REST & WebSocket API reference.
- [docs/DEPLOYMENT.md](file:///Users/akadubey1/Desktop/SeeForMe/docs/DEPLOYMENT.md) — Local setup & free cloud deployment guide (Neon/Supabase PostgreSQL + Upstash Redis + Google AI Studio / Groq free tier + EAS Build).
- [docs/RELEASE_CHECKLIST.md](file:///Users/akadubey1/Desktop/SeeForMe/docs/RELEASE_CHECKLIST.md) — Accessibility, security, and release checklist.

---

## Quick Start (Local Testing)

### 1. Start the FastAPI Backend (SQLite + In-Memory Cache)
```bash
cd backend
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env for live free-tier multimodal AI
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
API docs: `http://localhost:8000/docs`

### 2. Start the Mobile App
```bash
cd mobile
cp .env.example .env
npm start
```

### 3. Run Automated Tests
- **Backend (`pytest`):**
  ```bash
  cd backend && .venv/bin/pytest -v
  ```
- **Mobile (`tsc` & `jest`):**
  ```bash
  cd mobile && npx tsc --noEmit && npm test
  ```

---

## Completed Capabilities
- **4-Screen Accessible Onboarding & Auth:** Welcome, capabilities, accessibility preferences, contextual permissions, sign-up/login/logout, forgot/reset password, and instant Guest/Demo mode.
- **Voice-First Home Assistant:** Central `AssistantOrb` with 8 distinct accessible states (`idle`, `listening`, `capturing`, `processing`, `speaking`, `waiting_followup`, `error`, `offline`), live camera capture, push-to-talk audio recording, voice-command parsing (EN/HI), interruptible `expo-speech` TTS, and haptic confirmations.
- **Core Modules:** `WorldLens`, `ReadAnything` (with long-document chunking), `SmartShop`, `CurrencySense`, `SafePath` (with mobility-aid disclaimer), `MedAssist` (with dosage-safety guardrails), `Conversational AI` (session visual memory + WebSocket), and `Human Connect` (trusted contacts + explicit camera/location consents).
- **Accessibility & Theme System:** Dark/Light/High-Contrast themes, ≥48dp touch targets, semantic VoiceOver/TalkBack roles/labels, dynamic text scaling (`85%–160%`), reduced-motion support, and English + Hindi language support.
- **Backend & Persistence:** Normalized 10-table schema with Alembic migrations, PostgreSQL + Redis production support with SQLite + in-memory local testing fallbacks, EXIF-stripping temp image handling, rate limiting, and provider-independent free-tier AI adapters.

## Unconfigured Integrations & Known Limitations
- **Live Cloud AI Keys Not Pre-Provisioned:** By default, `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, and `OCR_SPACE_API_KEY` are blank in `.env.example`. Locally, `DEV_SIMULATED_AI=true` returns clearly labeled `[Dev Mode]` simulation responses; in production (`APP_ENV=production`), unconfigured keys return HTTP `503` without fabricating responses.
- **Always-On Background Wake Word:** Mobile OS restrictions prevent reliable always-on background hotword detection without custom native wake-word SDKs. SeeForMe provides instant central tap, push-to-talk, and foreground command recognition (`"Hey SeeForMe, what am I looking at?"`).
- **Physical Device / Store Signing:** `eas.json` and `app.json` are configured for EAS Build, while Apple/Google store signing credentials and physical device native builds require your developer account and `eas build` execution.
